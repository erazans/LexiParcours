import {useCallback, useEffect, useRef, useState} from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isOfflineFirestoreError,
  OperationType,
} from '../firebase';
import {UserProgress, VocabList, VocabListGroup} from '../types/vocab';
import {
  buildUserProfileCreatePayload,
  buildUserProfileUpdatePayload,
  buildVocabGroupCreatePayload,
  buildVocabGroupUpdatePayload,
  buildVocabListCreatePayload,
  buildVocabListUpdatePayload,
  mergeUserProgress,
  mergeVocabLists,
  parseRemoteProfile,
  parseRemoteVocabGroup,
  parseRemoteVocabList,
  profileSignature,
  sanitizeFirestoreId,
} from '../utils/cloudSync';

export type CloudSyncStatus =
  | 'signed-out'
  | 'syncing'
  | 'synced'
  | 'offline'
  | 'error';

export interface CloudSyncUser {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

export interface CloudSyncState {
  user: CloudSyncUser | null;
  authReady: boolean;
  signingIn: boolean;
  status: CloudSyncStatus;
  lastSyncedAt: number | null;
  errorMessage: string | null;
}

interface UseCloudSyncParams {
  lists: VocabList[];
  listGroups: VocabListGroup[];
  progress: UserProgress;
  deletedListIds: string[];
  onApplyRemoteState: (patch: {
    lists?: VocabList[];
    listGroups?: VocabListGroup[];
    progress?: UserProgress;
    deletedListIds?: string[];
  }) => void;
}

function listSignature(list: VocabList): string {
  return JSON.stringify({
    id: list.id,
    name: list.name,
    description: list.description,
    sourceLang: list.sourceLang,
    targetLang: list.targetLang,
    words: list.words.map((w) => ({
      id: w.id,
      term: w.term,
      reading: w.reading,
      romaji: w.romaji,
      translation: w.translation,
      easeFactor: w.easeFactor,
      intervalDays: w.intervalDays,
      repetitions: w.repetitions,
      nextReviewAt: w.nextReviewAt,
      correctCount: w.correctCount,
      wrongCount: w.wrongCount,
      mastery: w.mastery,
    })),
  });
}

function groupSignature(group: VocabListGroup): string {
  return JSON.stringify({
    id: group.id,
    name: group.name,
    listIds: group.listIds,
  });
}

function toCloudUser(u: User | null): CloudSyncUser | null {
  if (!u) return null;
  return {
    uid: u.uid,
    displayName: u.displayName,
    email: u.email,
    photoURL: u.photoURL,
  };
}

export function useCloudSync({
  lists,
  listGroups,
  progress,
  deletedListIds,
  onApplyRemoteState,
}: UseCloudSyncParams) {
  const [user, setUser] = useState<CloudSyncUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [status, setStatus] = useState<CloudSyncStatus>('signed-out');
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Latest local state refs for async operations without stale closures
  const localRef = useRef({lists, listGroups, progress, deletedListIds});
  localRef.current = {lists, listGroups, progress, deletedListIds};

  const applyRemoteRef = useRef(onApplyRemoteState);
  applyRemoteRef.current = onApplyRemoteState;

  // Sync tracking refs
  const readyForWritesRef = useRef(false);
  const lastProfileSigRef = useRef<string>('');
  const remoteListSigsRef = useRef<Map<string, string>>(new Map());
  const remoteGroupSigsRef = useRef<Map<string, string>>(new Map());
  const syncTimerRef = useRef<number | null>(null);

  const pushChangesToCloud = useCallback(
    async (uid: string, forceAll = false) => {
      if (!readyForWritesRef.current) return;
      const {
        lists: curLists,
        listGroups: curGroups,
        progress: curProgress,
        deletedListIds: curDeleted,
      } = localRef.current;

      let didWrite = false;
      const nextProfileSig = profileSignature(curProgress, curDeleted);

      try {
        if (forceAll || nextProfileSig !== lastProfileSigRef.current) {
          setStatus('syncing');
          const userPath = `users/${uid}`;
          try {
            await updateDoc(
              doc(db, 'users', uid),
              buildUserProfileUpdatePayload(curProgress, curDeleted),
            );
          } catch (err) {
            if (isOfflineFirestoreError(err)) {
              setStatus('offline');
              return;
            }
            handleFirestoreError(err, OperationType.UPDATE, userPath);
          }
          lastProfileSigRef.current = nextProfileSig;
          didWrite = true;
        }

        // Sync lists (create / update / delete)
        const currentListIds = new Set<string>();
        for (const list of curLists) {
          const safeId = sanitizeFirestoreId(list.id, 'list');
          currentListIds.add(safeId);
          const sig = listSignature(list);
          const prevSig = remoteListSigsRef.current.get(safeId);

          if (forceAll || prevSig !== sig) {
            setStatus('syncing');
            const listPath = `users/${uid}/lists/${safeId}`;
            const listRef = doc(db, 'users', uid, 'lists', safeId);
            if (!prevSig) {
              try {
                await setDoc(listRef, buildVocabListCreatePayload(uid, list));
              } catch (err) {
                if (isOfflineFirestoreError(err)) {
                  setStatus('offline');
                  return;
                }
                handleFirestoreError(err, OperationType.CREATE, listPath);
              }
            } else {
              try {
                await updateDoc(listRef, buildVocabListUpdatePayload(list));
              } catch (err) {
                if (isOfflineFirestoreError(err)) {
                  setStatus('offline');
                  return;
                }
                handleFirestoreError(err, OperationType.UPDATE, listPath);
              }
            }
            remoteListSigsRef.current.set(safeId, sig);
            didWrite = true;
          }
        }

        // Delete lists removed locally
        for (const remoteId of Array.from(remoteListSigsRef.current.keys())) {
          if (!currentListIds.has(remoteId)) {
            setStatus('syncing');
            const listPath = `users/${uid}/lists/${remoteId}`;
            try {
              await deleteDoc(doc(db, 'users', uid, 'lists', remoteId));
            } catch (err) {
              if (isOfflineFirestoreError(err)) {
                setStatus('offline');
                return;
              }
              handleFirestoreError(err, OperationType.DELETE, listPath);
            }
            remoteListSigsRef.current.delete(remoteId);
            didWrite = true;
          }
        }

        // Sync groups (create / update / delete)
        const currentGroupIds = new Set<string>();
        for (const group of curGroups) {
          if (group.listIds.length === 0) continue;
          const safeId = sanitizeFirestoreId(group.id, 'group');
          currentGroupIds.add(safeId);
          const sig = groupSignature(group);
          const prevSig = remoteGroupSigsRef.current.get(safeId);

          if (forceAll || prevSig !== sig) {
            setStatus('syncing');
            const groupPath = `users/${uid}/groups/${safeId}`;
            const groupRef = doc(db, 'users', uid, 'groups', safeId);
            if (!prevSig) {
              try {
                await setDoc(
                  groupRef,
                  buildVocabGroupCreatePayload(uid, group),
                );
              } catch (err) {
                if (isOfflineFirestoreError(err)) {
                  setStatus('offline');
                  return;
                }
                handleFirestoreError(err, OperationType.CREATE, groupPath);
              }
            } else {
              try {
                await updateDoc(groupRef, buildVocabGroupUpdatePayload(group));
              } catch (err) {
                if (isOfflineFirestoreError(err)) {
                  setStatus('offline');
                  return;
                }
                handleFirestoreError(err, OperationType.UPDATE, groupPath);
              }
            }
            remoteGroupSigsRef.current.set(safeId, sig);
            didWrite = true;
          }
        }

        for (const remoteId of Array.from(remoteGroupSigsRef.current.keys())) {
          if (!currentGroupIds.has(remoteId)) {
            setStatus('syncing');
            const groupPath = `users/${uid}/groups/${remoteId}`;
            try {
              await deleteDoc(doc(db, 'users', uid, 'groups', remoteId));
            } catch (err) {
              if (isOfflineFirestoreError(err)) {
                setStatus('offline');
                return;
              }
              handleFirestoreError(err, OperationType.DELETE, groupPath);
            }
            remoteGroupSigsRef.current.delete(remoteId);
            didWrite = true;
          }
        }

        if (didWrite || forceAll) {
          setLastSyncedAt(Date.now());
        }
        setStatus('synced');
        setErrorMessage(null);
      } catch (err) {
        setStatus('error');
        setErrorMessage(
          err instanceof Error
            ? 'Erreur lors de la synchronisation cloud.'
            : 'Erreur de synchronisation.',
        );
      }
    },
    [],
  );

  // Listen to Firebase Auth state and bootstrap real-time sync
  useEffect(() => {
    let unsubProfile: (() => void) | null = null;
    let unsubLists: (() => void) | null = null;
    let unsubGroups: (() => void) | null = null;
    let cancelled = false;

    const cleanupListeners = () => {
      unsubProfile?.();
      unsubLists?.();
      unsubGroups?.();
      unsubProfile = null;
      unsubLists = null;
      unsubGroups = null;
      readyForWritesRef.current = false;
      lastProfileSigRef.current = '';
      remoteListSigsRef.current = new Map();
      remoteGroupSigsRef.current = new Map();
    };

    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      cleanupListeners();
      setUser(toCloudUser(firebaseUser));
      setAuthReady(true);

      if (!firebaseUser) {
        setStatus('signed-out');
        setErrorMessage(null);
        return;
      }

      const uid = firebaseUser.uid;
      setStatus('syncing');
      setErrorMessage(null);

      try {
        const userDocRef = doc(db, 'users', uid);
        const userPath = `users/${uid}`;
        let userSnap;
        try {
          userSnap = await getDoc(userDocRef);
        } catch (err) {
          if (isOfflineFirestoreError(err)) {
            setStatus('offline');
            return;
          }
          handleFirestoreError(err, OperationType.GET, userPath);
        }

        if (cancelled) return;

        const {
          lists: curLists,
          listGroups: curGroups,
          progress: curProgress,
          deletedListIds: curDeleted,
        } = localRef.current;

        if (!userSnap.exists()) {
          // First-time cloud setup: create parent user doc first (Master Gate)
          try {
            await setDoc(
              userDocRef,
              buildUserProfileCreatePayload(uid, curProgress, curDeleted),
            );
          } catch (err) {
            if (isOfflineFirestoreError(err)) {
              setStatus('offline');
              return;
            }
            handleFirestoreError(err, OperationType.CREATE, userPath);
          }
          lastProfileSigRef.current = profileSignature(curProgress, curDeleted);

          // Upload local lists
          for (const list of curLists) {
            const safeId = sanitizeFirestoreId(list.id, 'list');
            const listPath = `users/${uid}/lists/${safeId}`;
            try {
              await setDoc(
                doc(db, 'users', uid, 'lists', safeId),
                buildVocabListCreatePayload(uid, list),
              );
              remoteListSigsRef.current.set(safeId, listSignature(list));
            } catch (err) {
              if (isOfflineFirestoreError(err)) {
                setStatus('offline');
                return;
              }
              handleFirestoreError(err, OperationType.CREATE, listPath);
            }
          }

          // Upload local groups
          for (const group of curGroups) {
            if (group.listIds.length === 0) continue;
            const safeId = sanitizeFirestoreId(group.id, 'group');
            const groupPath = `users/${uid}/groups/${safeId}`;
            try {
              await setDoc(
                doc(db, 'users', uid, 'groups', safeId),
                buildVocabGroupCreatePayload(uid, group),
              );
              remoteGroupSigsRef.current.set(safeId, groupSignature(group));
            } catch (err) {
              if (isOfflineFirestoreError(err)) {
                setStatus('offline');
                return;
              }
              handleFirestoreError(err, OperationType.CREATE, groupPath);
            }
          }
        } else {
          // Existing cloud account: fetch lists & groups and merge safely
          const listsQuery = query(
            collection(db, 'users', uid, 'lists'),
            where('ownerId', '==', uid),
          );
          const groupsQuery = query(
            collection(db, 'users', uid, 'groups'),
            where('ownerId', '==', uid),
          );

          let listsSnap;
          let groupsSnap;
          try {
            [listsSnap, groupsSnap] = await Promise.all([
              getDocs(listsQuery),
              getDocs(groupsQuery),
            ]);
          } catch (err) {
            if (isOfflineFirestoreError(err)) {
              setStatus('offline');
              return;
            }
            handleFirestoreError(
              err,
              OperationType.LIST,
              `users/${uid}/lists`,
            );
          }

          if (cancelled) return;

          const parsedProfile = parseRemoteProfile(
            userSnap.data() as Record<string, unknown>,
            curProgress,
          );
          const mergedDeleted = Array.from(
            new Set([...curDeleted, ...parsedProfile.deletedListIds]),
          ).slice(0, 200);
          const deletedSet = new Set(mergedDeleted);

          const mergedProgress = mergeUserProgress(
            curProgress,
            parsedProfile.progress,
          );

          // Merge remote & local lists
          const remoteListsMap = new Map<string, VocabList>();
          for (const docSnap of listsSnap.docs) {
            const parsed = parseRemoteVocabList(
              docSnap.data() as Record<string, unknown>,
            );
            if (parsed) {
              remoteListsMap.set(parsed.id, parsed);
              remoteListSigsRef.current.set(parsed.id, listSignature(parsed));
            }
          }

          const mergedListsMap = new Map<string, VocabList>(remoteListsMap);
          for (const localList of curLists) {
            if (deletedSet.has(localList.id)) continue;
            const remoteMatch = mergedListsMap.get(localList.id);
            if (remoteMatch) {
              mergedListsMap.set(
                localList.id,
                mergeVocabLists(localList, remoteMatch),
              );
            } else {
              mergedListsMap.set(localList.id, localList);
            }
          }

          const mergedLists = Array.from(mergedListsMap.values());

          // Merge remote & local groups
          const remoteGroupsMap = new Map<string, VocabListGroup>();
          for (const docSnap of groupsSnap.docs) {
            const parsed = parseRemoteVocabGroup(
              docSnap.data() as Record<string, unknown>,
            );
            if (parsed) {
              remoteGroupsMap.set(parsed.id, parsed);
              remoteGroupSigsRef.current.set(parsed.id, groupSignature(parsed));
            }
          }
          const mergedGroupsMap = new Map<string, VocabListGroup>(
            remoteGroupsMap,
          );
          for (const localGroup of curGroups) {
            if (!mergedGroupsMap.has(localGroup.id)) {
              mergedGroupsMap.set(localGroup.id, localGroup);
            }
          }
          const mergedGroups = Array.from(mergedGroupsMap.values());

          // Record remote baseline before applying merged state
          lastProfileSigRef.current = profileSignature(
            parsedProfile.progress,
            parsedProfile.deletedListIds,
          );

          applyRemoteRef.current({
            progress: mergedProgress,
            lists: mergedLists.length > 0 ? mergedLists : curLists,
            listGroups: mergedGroups,
            deletedListIds: mergedDeleted,
          });

          // Persist any merged improvements back to cloud
          const mergedProfileSig = profileSignature(
            mergedProgress,
            mergedDeleted,
          );
          if (mergedProfileSig !== lastProfileSigRef.current) {
            try {
              await updateDoc(
                userDocRef,
                buildUserProfileUpdatePayload(mergedProgress, mergedDeleted),
              );
              lastProfileSigRef.current = mergedProfileSig;
            } catch (err) {
              if (!isOfflineFirestoreError(err)) {
                handleFirestoreError(err, OperationType.UPDATE, userPath);
              }
            }
          }

          for (const list of mergedLists) {
            const safeId = sanitizeFirestoreId(list.id, 'list');
            const sig = listSignature(list);
            const prevSig = remoteListSigsRef.current.get(safeId);
            if (!prevSig) {
              try {
                await setDoc(
                  doc(db, 'users', uid, 'lists', safeId),
                  buildVocabListCreatePayload(uid, list),
                );
                remoteListSigsRef.current.set(safeId, sig);
              } catch (err) {
                if (!isOfflineFirestoreError(err)) {
                  handleFirestoreError(
                    err,
                    OperationType.CREATE,
                    `users/${uid}/lists/${safeId}`,
                  );
                }
              }
            } else if (prevSig !== sig) {
              try {
                await updateDoc(
                  doc(db, 'users', uid, 'lists', safeId),
                  buildVocabListUpdatePayload(list),
                );
                remoteListSigsRef.current.set(safeId, sig);
              } catch (err) {
                if (!isOfflineFirestoreError(err)) {
                  handleFirestoreError(
                    err,
                    OperationType.UPDATE,
                    `users/${uid}/lists/${safeId}`,
                  );
                }
              }
            }
          }

          for (const group of mergedGroups) {
            if (group.listIds.length === 0) continue;
            const safeId = sanitizeFirestoreId(group.id, 'group');
            const sig = groupSignature(group);
            if (!remoteGroupSigsRef.current.has(safeId)) {
              try {
                await setDoc(
                  doc(db, 'users', uid, 'groups', safeId),
                  buildVocabGroupCreatePayload(uid, group),
                );
                remoteGroupSigsRef.current.set(safeId, sig);
              } catch (err) {
                if (!isOfflineFirestoreError(err)) {
                  handleFirestoreError(
                    err,
                    OperationType.CREATE,
                    `users/${uid}/groups/${safeId}`,
                  );
                }
              }
            }
          }
        }

        if (cancelled) return;

        readyForWritesRef.current = true;
        setLastSyncedAt(Date.now());
        setStatus('synced');

        // Real-time listeners for live Android <-> Windows synchronization
        unsubProfile = onSnapshot(
          userDocRef,
          (snap) => {
            if (!snap.exists() || snap.metadata.hasPendingWrites) return;
            const parsed = parseRemoteProfile(
              snap.data() as Record<string, unknown>,
              localRef.current.progress,
            );
            const sig = profileSignature(
              parsed.progress,
              parsed.deletedListIds,
            );
            if (sig === lastProfileSigRef.current) return;
            lastProfileSigRef.current = sig;
            applyRemoteRef.current({
              progress: parsed.progress,
              deletedListIds: parsed.deletedListIds,
            });
            setLastSyncedAt(Date.now());
            setStatus('synced');
          },
          (err) => {
            if (isOfflineFirestoreError(err)) {
              setStatus('offline');
              return;
            }
            handleFirestoreError(err, OperationType.GET, userPath);
          },
        );

        const listsQueryLive = query(
          collection(db, 'users', uid, 'lists'),
          where('ownerId', '==', uid),
        );
        unsubLists = onSnapshot(
          listsQueryLive,
          (snap) => {
            if (snap.metadata.hasPendingWrites) return;
            const nextLists: VocabList[] = [];
            const nextSigs = new Map<string, string>();
            let changed = snap.docs.length !== remoteListSigsRef.current.size;

            for (const d of snap.docs) {
              const parsed = parseRemoteVocabList(
                d.data() as Record<string, unknown>,
              );
              if (!parsed) continue;
              nextLists.push(parsed);
              const sig = listSignature(parsed);
              nextSigs.set(parsed.id, sig);
              if (remoteListSigsRef.current.get(parsed.id) !== sig) {
                changed = true;
              }
            }

            if (!changed) return;
            remoteListSigsRef.current = nextSigs;
            if (nextLists.length > 0) {
              // Keep stable ordering: jp-lecon-* sorted naturally, custom lists first
              nextLists.sort((a, b) => {
                const aStarter = a.id.startsWith('jp-lecon-');
                const bStarter = b.id.startsWith('jp-lecon-');
                if (aStarter !== bStarter) return aStarter ? 1 : -1;
                if (aStarter && bStarter) {
                  return a.id.localeCompare(b.id, undefined, {numeric: true});
                }
                return b.updatedAt - a.updatedAt;
              });
              applyRemoteRef.current({lists: nextLists});
            }
            setLastSyncedAt(Date.now());
            setStatus('synced');
          },
          (err) => {
            if (isOfflineFirestoreError(err)) {
              setStatus('offline');
              return;
            }
            handleFirestoreError(
              err,
              OperationType.LIST,
              `users/${uid}/lists`,
            );
          },
        );

        const groupsQueryLive = query(
          collection(db, 'users', uid, 'groups'),
          where('ownerId', '==', uid),
        );
        unsubGroups = onSnapshot(
          groupsQueryLive,
          (snap) => {
            if (snap.metadata.hasPendingWrites) return;
            const nextGroups: VocabListGroup[] = [];
            const nextSigs = new Map<string, string>();
            let changed = snap.docs.length !== remoteGroupSigsRef.current.size;

            for (const d of snap.docs) {
              const parsed = parseRemoteVocabGroup(
                d.data() as Record<string, unknown>,
              );
              if (!parsed) continue;
              nextGroups.push(parsed);
              const sig = groupSignature(parsed);
              nextSigs.set(parsed.id, sig);
              if (remoteGroupSigsRef.current.get(parsed.id) !== sig) {
                changed = true;
              }
            }

            if (!changed) return;
            remoteGroupSigsRef.current = nextSigs;
            nextGroups.sort((a, b) => b.createdAt - a.createdAt);
            applyRemoteRef.current({listGroups: nextGroups});
            setLastSyncedAt(Date.now());
            setStatus('synced');
          },
          (err) => {
            if (isOfflineFirestoreError(err)) {
              setStatus('offline');
              return;
            }
            handleFirestoreError(
              err,
              OperationType.LIST,
              `users/${uid}/groups`,
            );
          },
        );
      } catch (err) {
        setStatus('error');
        setErrorMessage(
          err instanceof Error
            ? 'Impossible de synchroniser vos données pour le moment.'
            : 'Erreur de synchronisation.',
        );
      }
    });

    return () => {
      cancelled = true;
      cleanupListeners();
      unsubAuth();
    };
  }, []);

  // Debounced outgoing sync when local state changes while authenticated
  useEffect(() => {
    if (!user || !readyForWritesRef.current) return;

    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
    }

    syncTimerRef.current = window.setTimeout(() => {
      void pushChangesToCloud(user.uid, false);
    }, 450);

    return () => {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
      }
    };
  }, [user, lists, listGroups, progress, deletedListIds, pushChangesToCloud]);

  // Complete any pending redirect auth result if present
  useEffect(() => {
    void getRedirectResult(auth).catch((err) => {
      console.error('Google Sign-In redirect result error:', err);
    });
  }, []);

  const clearCloudError = useCallback(() => {
    setErrorMessage(null);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    if (signingIn) return;
    setErrorMessage(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      console.error('Google Sign-In error:', err);
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as {code?: unknown}).code)
          : '';
      if (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request'
      ) {
        return;
      }
      if (code === 'auth/popup-blocked') {
        setErrorMessage(
          'La fenêtre de connexion Google a été bloquée. Autorisez les pop-ups puis réessayez.',
        );
        return;
      }
      if (code === 'auth/unauthorized-domain') {
        const host =
          typeof window !== 'undefined' ? window.location.hostname : 'actuel';
        setErrorMessage(
          `Domaine « ${host} » non autorisé par Firebase Auth (${code}). Si vous utilisez une ancienne version de l’application installée (.exe/.apk), regénérez et réinstallez-la pour utiliser le domaine autorisé.`,
        );
        return;
      }
      if (code === 'auth/operation-not-allowed') {
        setErrorMessage(
          'La connexion Google n’est pas activée dans la console Firebase Authentication.',
        );
        return;
      }
      if (code === 'auth/network-request-failed') {
        setErrorMessage(
          'Impossible de joindre Google : vérifiez votre connexion internet ou votre pare-feu.',
        );
        return;
      }
      if (code === 'auth/web-storage-unsupported') {
        setErrorMessage(
          'Le stockage navigateur / cookies tiers est bloqué. Autorisez les cookies pour activer la connexion Google.',
        );
        return;
      }
      setErrorMessage(
        code
          ? `Connexion Google impossible (${code}). Réessayez ou vérifiez les pop-ups et votre connexion.`
          : 'Connexion Google impossible pour le moment. Vérifiez votre connexion internet.',
      );
    } finally {
      setSigningIn(false);
    }
  }, [signingIn]);

  const signOutGoogle = useCallback(async () => {
    setErrorMessage(null);
    try {
      await signOut(auth);
      setStatus('signed-out');
      setLastSyncedAt(null);
    } catch {
      setErrorMessage('Impossible de vous déconnecter.');
    }
  }, []);

  const syncNow = useCallback(async () => {
    if (!user) return;
    await pushChangesToCloud(user.uid, true);
  }, [user, pushChangesToCloud]);

  return {
    cloudSync: {
      user,
      authReady,
      signingIn,
      status,
      lastSyncedAt,
      errorMessage,
    } as CloudSyncState,
    signInWithGoogle,
    signOutGoogle,
    syncNow,
    clearCloudError,
  };
}
