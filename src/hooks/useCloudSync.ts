import {useCallback, useEffect, useRef, useState} from 'react';
import {
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  isOfflineFirestoreError,
  OperationType,
} from '../firebase';
import {UserProgress, VocabList, VocabListGroup} from '../types/vocab';
import {
  mergeUserProgress,
  mergeVocabLists,
  parseRemoteProfile,
  parseRemoteVocabGroup,
  parseRemoteVocabList,
  profileSignature,
  sanitizeFirestoreId,
} from '../utils/cloudSync';
import {
  decryptJsonPayload,
  DerivedVaultCredentials,
  deriveVaultCredentials,
  encryptJsonPayload,
  generateSecretSyncKey,
  maskSecretSyncKey,
  parseSecretSyncKey,
} from '../utils/syncCrypto';

const SYNC_SECRET_STORAGE_KEY = 'lexiparcours_sync_secret_key_v1';

export type CloudSyncStatus =
  | 'disconnected'
  | 'syncing'
  | 'synced'
  | 'offline'
  | 'error';

export interface CloudSyncState {
  connected: boolean;
  syncKey: string | null;
  shortKeyLabel: string | null;
  connecting: boolean;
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

interface EncryptedProfilePayload {
  xp: number;
  dailyXp: number;
  dailyGoalXp: number;
  streakDays: number;
  streakFreezeEnabled: boolean;
  lastStudyDate: string;
  theme: string;
  soundEffectsEnabled: boolean;
  speakOnTokenClick: boolean;
  readingDisplayMode: string;
  progressiveKanji: boolean;
  completedLevels: UserProgress['completedLevels'];
  characterMastery: UserProgress['characterMastery'];
  workbookScores?: UserProgress['workbookScores'];
  studyHistory?: string[];
  flashcardLimits?: UserProgress['flashcardLimits'];
  flashcardDailyState?: UserProgress['flashcardDailyState'];
  totalExercisesCompleted: number;
  activeListId: string;
  deletedListIds: string[];
  notifications: {
    enabled: boolean;
    dailyReminderTime: string;
    remindStreak: boolean;
    remindFlashcards: boolean;
    lastNotifiedDate: string;
  };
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
      reading: w.reading ?? '',
      romaji: w.romaji ?? '',
      phonetic: w.phonetic ?? '',
      translation: w.translation,
      exampleSentence: w.exampleSentence ?? '',
      exampleTranslation: w.exampleTranslation ?? '',
      category: w.category ?? '',
      favorite: Boolean(w.favorite),
      personalNote: w.personalNote ?? '',
      easeFactor: w.easeFactor,
      intervalDays: w.intervalDays,
      repetitions: w.repetitions,
      nextReviewAt: w.nextReviewAt,
      correctCount: w.correctCount,
      wrongCount: w.wrongCount,
      mastery: w.mastery,
      needsErrorReview: w.needsErrorReview ?? null,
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

function serializeProfileForEncryption(
  progress: UserProgress,
  deletedListIds: string[],
): EncryptedProfilePayload {
  return {
    xp: progress.xp,
    dailyXp: progress.dailyXp,
    dailyGoalXp: progress.dailyGoalXp,
    streakDays: progress.streakDays,
    streakFreezeEnabled: Boolean(progress.streakFreezeEnabled),
    lastStudyDate: progress.lastStudyDate ?? '',
    theme: progress.theme,
    soundEffectsEnabled: progress.soundEffectsEnabled,
    speakOnTokenClick: progress.speakOnTokenClick,
    readingDisplayMode: progress.readingDisplayMode,
    progressiveKanji: progress.progressiveKanji,
    completedLevels: progress.completedLevels,
    characterMastery: progress.characterMastery,
    workbookScores: progress.workbookScores ?? {},
    studyHistory: (progress.studyHistory ?? []).slice(-60),
    flashcardLimits: progress.flashcardLimits,
    flashcardDailyState: progress.flashcardDailyState,
    totalExercisesCompleted: progress.totalExercisesCompleted,
    activeListId: progress.activeListId ?? '',
    deletedListIds: Array.from(new Set(deletedListIds)).slice(0, 200),
    notifications: {
      enabled: Boolean(progress.notifications?.enabled),
      dailyReminderTime: progress.notifications?.dailyReminderTime || '19:00',
      remindStreak: Boolean(progress.notifications?.remindStreak ?? true),
      remindFlashcards: Boolean(
        progress.notifications?.remindFlashcards ?? true,
      ),
      lastNotifiedDate: progress.notifications?.lastNotifiedDate ?? '',
    },
  };
}

function serializeListForEncryption(list: VocabList): Record<string, unknown> {
  return {
    id: sanitizeFirestoreId(list.id, 'list'),
    name: list.name,
    description: list.description ?? '',
    sourceLang: list.sourceLang || 'fr-FR',
    targetLang: list.targetLang || 'ja-JP',
    words: (list.words || []).slice(0, 600),
    clientUpdatedAt: Number(list.updatedAt ?? Date.now()),
  };
}

function serializeGroupForEncryption(
  group: VocabListGroup,
): Record<string, unknown> {
  return {
    id: sanitizeFirestoreId(group.id, 'group'),
    name: group.name,
    listIds: group.listIds.slice(0, 50),
    clientCreatedAt: Number(group.createdAt ?? Date.now()),
  };
}

function parseRevisionMap(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === 'number' && Number.isFinite(v)) {
      out[k] = v;
    }
  }
  return out;
}

function sortSyncedLists(lists: VocabList[]): VocabList[] {
  return [...lists].sort((a, b) => {
    const aStarter = a.id.startsWith('jp-lecon-');
    const bStarter = b.id.startsWith('jp-lecon-');
    if (aStarter !== bStarter) return aStarter ? 1 : -1;
    if (aStarter && bStarter) {
      return a.id.localeCompare(b.id, undefined, {numeric: true});
    }
    return b.updatedAt - a.updatedAt;
  });
}

function readStoredSyncKey(): string | null {
  try {
    const raw = localStorage.getItem(SYNC_SECRET_STORAGE_KEY);
    if (!raw) return null;
    return parseSecretSyncKey(raw);
  } catch {
    return null;
  }
}

function persistSyncKey(key: string | null): void {
  try {
    if (key) {
      localStorage.setItem(SYNC_SECRET_STORAGE_KEY, key);
    } else {
      localStorage.removeItem(SYNC_SECRET_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function useCloudSync({
  lists,
  listGroups,
  progress,
  deletedListIds,
  onApplyRemoteState,
}: UseCloudSyncParams) {
  const [syncKey, setSyncKey] = useState<string | null>(() =>
    readStoredSyncKey(),
  );
  const [connecting, setConnecting] = useState(false);
  const [status, setStatus] = useState<CloudSyncStatus>(() =>
    readStoredSyncKey() ? 'syncing' : 'disconnected',
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Latest local state refs for async operations without stale closures
  const localRef = useRef({lists, listGroups, progress, deletedListIds});
  localRef.current = {lists, listGroups, progress, deletedListIds};

  const applyRemoteRef = useRef(onApplyRemoteState);
  applyRemoteRef.current = onApplyRemoteState;

  // Active vault tracking refs
  const credsRef = useRef<DerivedVaultCredentials | null>(null);
  const readyForWritesRef = useRef(false);
  const lastProfileSigRef = useRef<string>('');
  const lastProfileCipherRef = useRef<string>('');
  const remoteListSigsRef = useRef<Map<string, string>>(new Map());
  const remoteListRevsRef = useRef<Record<string, number>>({});
  const remoteListsCacheRef = useRef<Map<string, VocabList>>(new Map());
  const remoteGroupSigsRef = useRef<Map<string, string>>(new Map());
  const remoteGroupRevsRef = useRef<Record<string, number>>({});
  const remoteGroupsCacheRef = useRef<Map<string, VocabListGroup>>(new Map());
  const syncTimerRef = useRef<number | null>(null);
  const isPushingRef = useRef(false);
  const pendingPushRef = useRef(false);
  const pendingForceAllRef = useRef(false);

  const pushChangesToVault = useCallback(async (forceAll = false) => {
    const creds = credsRef.current;
    if (!creds || !readyForWritesRef.current) return;
    if (isPushingRef.current) {
      pendingPushRef.current = true;
      if (forceAll) pendingForceAllRef.current = true;
      return;
    }

    const {
      lists: curLists,
      listGroups: curGroups,
      progress: curProgress,
      deletedListIds: curDeleted,
    } = localRef.current;

    const nextProfileSig = profileSignature(curProgress, curDeleted);
    const profileChanged = forceAll || nextProfileSig !== lastProfileSigRef.current;

    // Detect list changes
    const currentListIds = new Set<string>();
    const listsToWrite: {safeId: string; list: VocabList; sig: string; isNew: boolean}[] = [];
    for (const list of curLists.slice(0, 100)) {
      const safeId = sanitizeFirestoreId(list.id, 'list');
      currentListIds.add(safeId);
      const sig = listSignature(list);
      const prevSig = remoteListSigsRef.current.get(safeId);
      if (forceAll || prevSig !== sig) {
        listsToWrite.push({safeId, list, sig, isNew: !prevSig});
      }
    }
    const listIdsToDelete: string[] = [];
    for (const remoteId of Object.keys(remoteListRevsRef.current)) {
      if (!currentListIds.has(remoteId)) {
        listIdsToDelete.push(remoteId);
      }
    }

    // Detect group changes
    const currentGroupIds = new Set<string>();
    const groupsToWrite: {
      safeId: string;
      group: VocabListGroup;
      sig: string;
      isNew: boolean;
    }[] = [];
    for (const group of curGroups.slice(0, 50)) {
      if (group.listIds.length === 0) continue;
      const safeId = sanitizeFirestoreId(group.id, 'group');
      currentGroupIds.add(safeId);
      const sig = groupSignature(group);
      const prevSig = remoteGroupSigsRef.current.get(safeId);
      if (forceAll || prevSig !== sig) {
        groupsToWrite.push({safeId, group, sig, isNew: !prevSig});
      }
    }
    const groupIdsToDelete: string[] = [];
    for (const remoteId of Object.keys(remoteGroupRevsRef.current)) {
      if (!currentGroupIds.has(remoteId)) {
        groupIdsToDelete.push(remoteId);
      }
    }

    const hasSubcollectionChanges =
      listsToWrite.length > 0 ||
      listIdsToDelete.length > 0 ||
      groupsToWrite.length > 0 ||
      groupIdsToDelete.length > 0;

    if (!profileChanged && !hasSubcollectionChanges) {
      return;
    }

    isPushingRef.current = true;
    setStatus('syncing');

    try {
      const now = Date.now();
      const nextListRevs = {...remoteListRevsRef.current};
      const nextGroupRevs = {...remoteGroupRevsRef.current};

      // 1. Write modified lists
      for (const item of listsToWrite) {
        const encrypted = await encryptJsonPayload(
          creds.aesKey,
          serializeListForEncryption(item.list),
        );
        const listPath = `syncVaults/${creds.vaultId}/lists/${item.safeId}`;
        const listRef = doc(db, 'syncVaults', creds.vaultId, 'lists', item.safeId);
        const rev = Math.max(now, (nextListRevs[item.safeId] ?? 0) + 1);
        try {
          if (item.isNew) {
            await setDoc(listRef, {
              id: item.safeId,
              vaultId: creds.vaultId,
              writeProof: creds.writeProof,
              iv: encrypted.iv,
              ciphertext: encrypted.ciphertext,
              clientUpdatedAt: rev,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } else {
            await updateDoc(listRef, {
              iv: encrypted.iv,
              ciphertext: encrypted.ciphertext,
              clientUpdatedAt: rev,
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          if (isOfflineFirestoreError(err)) {
            setStatus('offline');
            return;
          }
          // Fallback to setDoc if subdoc didn't exist remotely yet
          try {
            await setDoc(listRef, {
              id: item.safeId,
              vaultId: creds.vaultId,
              writeProof: creds.writeProof,
              iv: encrypted.iv,
              ciphertext: encrypted.ciphertext,
              clientUpdatedAt: rev,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } catch (innerErr) {
            if (isOfflineFirestoreError(innerErr)) {
              setStatus('offline');
              return;
            }
            handleFirestoreError(innerErr, OperationType.WRITE, listPath);
          }
        }
        nextListRevs[item.safeId] = rev;
        remoteListSigsRef.current.set(item.safeId, item.sig);
        remoteListsCacheRef.current.set(item.safeId, item.list);
      }

      // 2. Remove deleted list IDs from next revision map (subdocs deleted after vault update)
      for (const remoteId of listIdsToDelete) {
        delete nextListRevs[remoteId];
      }

      // 3. Write modified groups
      for (const item of groupsToWrite) {
        const encrypted = await encryptJsonPayload(
          creds.aesKey,
          serializeGroupForEncryption(item.group),
        );
        const groupPath = `syncVaults/${creds.vaultId}/groups/${item.safeId}`;
        const groupRef = doc(db, 'syncVaults', creds.vaultId, 'groups', item.safeId);
        const rev = Math.max(now, (nextGroupRevs[item.safeId] ?? 0) + 1);
        try {
          if (item.isNew) {
            await setDoc(groupRef, {
              id: item.safeId,
              vaultId: creds.vaultId,
              writeProof: creds.writeProof,
              iv: encrypted.iv,
              ciphertext: encrypted.ciphertext,
              clientUpdatedAt: rev,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } else {
            await updateDoc(groupRef, {
              iv: encrypted.iv,
              ciphertext: encrypted.ciphertext,
              clientUpdatedAt: rev,
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          if (isOfflineFirestoreError(err)) {
            setStatus('offline');
            return;
          }
          try {
            await setDoc(groupRef, {
              id: item.safeId,
              vaultId: creds.vaultId,
              writeProof: creds.writeProof,
              iv: encrypted.iv,
              ciphertext: encrypted.ciphertext,
              clientUpdatedAt: rev,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } catch (innerErr) {
            if (isOfflineFirestoreError(innerErr)) {
              setStatus('offline');
              return;
            }
            handleFirestoreError(innerErr, OperationType.WRITE, groupPath);
          }
        }
        nextGroupRevs[item.safeId] = rev;
        remoteGroupSigsRef.current.set(item.safeId, item.sig);
        remoteGroupsCacheRef.current.set(item.safeId, item.group);
      }

      // 4. Remove deleted group IDs from next revision map (subdocs deleted after vault update)
      for (const remoteId of groupIdsToDelete) {
        delete nextGroupRevs[remoteId];
      }

      // 5. Update parent vault document FIRST with encrypted profile + updated revision maps
      //    so Firestore rules can verify subcollection deletions only target unreferenced docs
      const encryptedProfile = await encryptJsonPayload(
        creds.aesKey,
        serializeProfileForEncryption(curProgress, curDeleted),
      );

      const vaultPath = `syncVaults/${creds.vaultId}`;
      const vaultRef = doc(db, 'syncVaults', creds.vaultId);
      try {
        await updateDoc(vaultRef, {
          profileIv: encryptedProfile.iv,
          profileCiphertext: encryptedProfile.ciphertext,
          listRevisions: nextListRevs,
          groupRevisions: nextGroupRevs,
          clientUpdatedAt: now,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        if (isOfflineFirestoreError(err)) {
          setStatus('offline');
          return;
        }
        handleFirestoreError(err, OperationType.UPDATE, vaultPath);
      }

      lastProfileSigRef.current = nextProfileSig;
      lastProfileCipherRef.current = encryptedProfile.ciphertext;
      remoteListRevsRef.current = nextListRevs;
      remoteGroupRevsRef.current = nextGroupRevs;

      // 6. Now safely garbage-collect orphaned subcollection documents
      for (const remoteId of listIdsToDelete) {
        const listRef = doc(db, 'syncVaults', creds.vaultId, 'lists', remoteId);
        try {
          await deleteDoc(listRef);
        } catch (err) {
          if (isOfflineFirestoreError(err)) {
            setStatus('offline');
            return;
          }
        }
        remoteListSigsRef.current.delete(remoteId);
        remoteListsCacheRef.current.delete(remoteId);
      }

      for (const remoteId of groupIdsToDelete) {
        const groupRef = doc(db, 'syncVaults', creds.vaultId, 'groups', remoteId);
        try {
          await deleteDoc(groupRef);
        } catch (err) {
          if (isOfflineFirestoreError(err)) {
            setStatus('offline');
            return;
          }
        }
        remoteGroupSigsRef.current.delete(remoteId);
        remoteGroupsCacheRef.current.delete(remoteId);
      }

      setLastSyncedAt(Date.now());
      setStatus('synced');
      setErrorMessage(null);
    } catch (err) {
      setStatus('error');
      setErrorMessage(
        err instanceof Error
          ? 'Erreur lors de la synchronisation cloud chiffrée.'
          : 'Erreur de synchronisation.',
      );
    } finally {
      isPushingRef.current = false;
      if (pendingPushRef.current && credsRef.current && readyForWritesRef.current) {
        const nextForce = pendingForceAllRef.current;
        pendingPushRef.current = false;
        pendingForceAllRef.current = false;
        void pushChangesToVault(nextForce);
      }
    }
  }, []);

  // Bootstrap & maintain real-time listener whenever syncKey changes
  useEffect(() => {
    let unsubVault: (() => void) | null = null;
    let cancelled = false;

    const resetTracking = () => {
      unsubVault?.();
      unsubVault = null;
      credsRef.current = null;
      readyForWritesRef.current = false;
      lastProfileSigRef.current = '';
      lastProfileCipherRef.current = '';
      remoteListSigsRef.current = new Map();
      remoteListRevsRef.current = {};
      remoteListsCacheRef.current = new Map();
      remoteGroupSigsRef.current = new Map();
      remoteGroupRevsRef.current = {};
      remoteGroupsCacheRef.current = new Map();
    };

    if (!syncKey) {
      resetTracking();
      setStatus('disconnected');
      setErrorMessage(null);
      return;
    }

    const bootstrapVault = async () => {
      resetTracking();
      setStatus('syncing');
      setErrorMessage(null);

      try {
        const creds = await deriveVaultCredentials(syncKey);
        if (cancelled) return;
        credsRef.current = creds;

        const vaultPath = `syncVaults/${creds.vaultId}`;
        const vaultRef = doc(db, 'syncVaults', creds.vaultId);

        let vaultSnap;
        try {
          vaultSnap = await getDoc(vaultRef);
        } catch (err) {
          if (isOfflineFirestoreError(err)) {
            setStatus('offline');
            return;
          }
          handleFirestoreError(err, OperationType.GET, vaultPath);
        }

        if (cancelled) return;

        const {
          lists: curLists,
          listGroups: curGroups,
          progress: curProgress,
          deletedListIds: curDeleted,
        } = localRef.current;

        if (!vaultSnap.exists()) {
          // First-time vault creation: create parent vault doc first (Master Gate),
          // then upload encrypted lists & groups, then update revision maps.
          const now = Date.now();
          const encryptedProfile = await encryptJsonPayload(
            creds.aesKey,
            serializeProfileForEncryption(curProgress, curDeleted),
          );

          try {
            await setDoc(vaultRef, {
              vaultId: creds.vaultId,
              writeProof: creds.writeProof,
              version: 1,
              profileIv: encryptedProfile.iv,
              profileCiphertext: encryptedProfile.ciphertext,
              listRevisions: {},
              groupRevisions: {},
              clientUpdatedAt: now,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            if (isOfflineFirestoreError(err)) {
              setStatus('offline');
              return;
            }
            handleFirestoreError(err, OperationType.CREATE, vaultPath);
          }

          if (cancelled) return;

          const initialListRevs: Record<string, number> = {};
          for (const list of curLists.slice(0, 100)) {
            const safeId = sanitizeFirestoreId(list.id, 'list');
            const encryptedList = await encryptJsonPayload(
              creds.aesKey,
              serializeListForEncryption(list),
            );
            const listPath = `syncVaults/${creds.vaultId}/lists/${safeId}`;
            try {
              await setDoc(
                doc(db, 'syncVaults', creds.vaultId, 'lists', safeId),
                {
                  id: safeId,
                  vaultId: creds.vaultId,
                  writeProof: creds.writeProof,
                  iv: encryptedList.iv,
                  ciphertext: encryptedList.ciphertext,
                  clientUpdatedAt: now,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                },
              );
              initialListRevs[safeId] = now;
              remoteListSigsRef.current.set(safeId, listSignature(list));
              remoteListsCacheRef.current.set(safeId, list);
            } catch (err) {
              if (isOfflineFirestoreError(err)) {
                setStatus('offline');
                return;
              }
              handleFirestoreError(err, OperationType.CREATE, listPath);
            }
          }

          const initialGroupRevs: Record<string, number> = {};
          for (const group of curGroups.slice(0, 50)) {
            if (group.listIds.length === 0) continue;
            const safeId = sanitizeFirestoreId(group.id, 'group');
            const encryptedGroup = await encryptJsonPayload(
              creds.aesKey,
              serializeGroupForEncryption(group),
            );
            const groupPath = `syncVaults/${creds.vaultId}/groups/${safeId}`;
            try {
              await setDoc(
                doc(db, 'syncVaults', creds.vaultId, 'groups', safeId),
                {
                  id: safeId,
                  vaultId: creds.vaultId,
                  writeProof: creds.writeProof,
                  iv: encryptedGroup.iv,
                  ciphertext: encryptedGroup.ciphertext,
                  clientUpdatedAt: now,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                },
              );
              initialGroupRevs[safeId] = now;
              remoteGroupSigsRef.current.set(safeId, groupSignature(group));
              remoteGroupsCacheRef.current.set(safeId, group);
            } catch (err) {
              if (isOfflineFirestoreError(err)) {
                setStatus('offline');
                return;
              }
              handleFirestoreError(err, OperationType.CREATE, groupPath);
            }
          }

          if (
            Object.keys(initialListRevs).length > 0 ||
            Object.keys(initialGroupRevs).length > 0
          ) {
            try {
              await updateDoc(vaultRef, {
                profileIv: encryptedProfile.iv,
                profileCiphertext: encryptedProfile.ciphertext,
                listRevisions: initialListRevs,
                groupRevisions: initialGroupRevs,
                clientUpdatedAt: Date.now(),
                updatedAt: serverTimestamp(),
              });
            } catch (err) {
              if (isOfflineFirestoreError(err)) {
                setStatus('offline');
                return;
              }
              handleFirestoreError(err, OperationType.UPDATE, vaultPath);
            }
          }

          lastProfileSigRef.current = profileSignature(curProgress, curDeleted);
          lastProfileCipherRef.current = encryptedProfile.ciphertext;
          remoteListRevsRef.current = initialListRevs;
          remoteGroupRevsRef.current = initialGroupRevs;
        } else {
          // Existing vault found: decrypt profile + lists + groups and merge safely!
          const vData = vaultSnap.data() as Record<string, unknown>;
          const remoteProfileRaw = await decryptJsonPayload<
            Record<string, unknown>
          >(
            creds.aesKey,
            String(vData.profileIv || ''),
            String(vData.profileCiphertext || ''),
          );
          if (cancelled) return;

          const parsedProfile = parseRemoteProfile(
            remoteProfileRaw,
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

          const remoteListRevs = parseRevisionMap(vData.listRevisions);
          const remoteGroupRevs = parseRevisionMap(vData.groupRevisions);

          // Fetch & decrypt all remote lists listed in listRevisions
          const remoteListsMap = new Map<string, VocabList>();
          await Promise.all(
            Object.keys(remoteListRevs).map(async (listId) => {
              try {
                const snap = await getDoc(
                  doc(db, 'syncVaults', creds.vaultId, 'lists', listId),
                );
                if (!snap.exists()) return;
                const ld = snap.data() as Record<string, unknown>;
                const decrypted = await decryptJsonPayload<
                  Record<string, unknown>
                >(creds.aesKey, String(ld.iv || ''), String(ld.ciphertext || ''));
                const parsed = parseRemoteVocabList(decrypted);
                if (parsed) {
                  remoteListsMap.set(parsed.id, parsed);
                  remoteListSigsRef.current.set(
                    sanitizeFirestoreId(parsed.id, 'list'),
                    listSignature(parsed),
                  );
                  remoteListsCacheRef.current.set(
                    sanitizeFirestoreId(parsed.id, 'list'),
                    parsed,
                  );
                }
              } catch (e) {
                console.warn('Skipping unreadable encrypted list:', listId, e);
              }
            }),
          );

          // Fetch & decrypt all remote groups listed in groupRevisions
          const remoteGroupsMap = new Map<string, VocabListGroup>();
          await Promise.all(
            Object.keys(remoteGroupRevs).map(async (groupId) => {
              try {
                const snap = await getDoc(
                  doc(db, 'syncVaults', creds.vaultId, 'groups', groupId),
                );
                if (!snap.exists()) return;
                const gd = snap.data() as Record<string, unknown>;
                const decrypted = await decryptJsonPayload<
                  Record<string, unknown>
                >(creds.aesKey, String(gd.iv || ''), String(gd.ciphertext || ''));
                const parsed = parseRemoteVocabGroup(decrypted);
                if (parsed) {
                  remoteGroupsMap.set(parsed.id, parsed);
                  remoteGroupSigsRef.current.set(
                    sanitizeFirestoreId(parsed.id, 'group'),
                    groupSignature(parsed),
                  );
                  remoteGroupsCacheRef.current.set(
                    sanitizeFirestoreId(parsed.id, 'group'),
                    parsed,
                  );
                }
              } catch (e) {
                console.warn('Skipping unreadable encrypted group:', groupId, e);
              }
            }),
          );

          if (cancelled) return;

          // Merge lists safely without dropping either device's progress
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
          const mergedLists = sortSyncedLists(Array.from(mergedListsMap.values()));

          // Merge groups safely
          const mergedGroupsMap = new Map<string, VocabListGroup>(
            remoteGroupsMap,
          );
          for (const localGroup of curGroups) {
            if (!mergedGroupsMap.has(localGroup.id)) {
              mergedGroupsMap.set(localGroup.id, localGroup);
            }
          }
          const mergedGroups = Array.from(mergedGroupsMap.values()).sort(
            (a, b) => b.createdAt - a.createdAt,
          );

          // Record remote baseline before applying merged state
          lastProfileSigRef.current = profileSignature(
            parsedProfile.progress,
            parsedProfile.deletedListIds,
          );
          lastProfileCipherRef.current = String(vData.profileCiphertext || '');
          remoteListRevsRef.current = remoteListRevs;
          remoteGroupRevsRef.current = remoteGroupRevs;

          applyRemoteRef.current({
            progress: mergedProgress,
            lists: mergedLists.length > 0 ? mergedLists : curLists,
            listGroups: mergedGroups,
            deletedListIds: mergedDeleted,
          });

          // Persist any merged improvements back to vault immediately
          localRef.current = {
            lists: mergedLists.length > 0 ? mergedLists : curLists,
            listGroups: mergedGroups,
            progress: mergedProgress,
            deletedListIds: mergedDeleted,
          };
          readyForWritesRef.current = true;
          await pushChangesToVault(false);
        }

        if (cancelled) return;

        readyForWritesRef.current = true;
        setLastSyncedAt(Date.now());
        setStatus('synced');

        // Subscribe to real-time updates on the single parent vault document!
        unsubVault = onSnapshot(
          vaultRef,
          async (snap) => {
            if (!snap.exists() || snap.metadata.hasPendingWrites || cancelled) {
              return;
            }
            const data = snap.data() as Record<string, unknown>;
            const incomingCipher = String(data.profileCiphertext || '');
            const incomingIv = String(data.profileIv || '');
            const incomingListRevs = parseRevisionMap(data.listRevisions);
            const incomingGroupRevs = parseRevisionMap(data.groupRevisions);

            let didApplyAnything = false;

            // 1. Decrypt profile if ciphertext changed
            if (incomingCipher && incomingCipher !== lastProfileCipherRef.current) {
              try {
                const decryptedProfile = await decryptJsonPayload<
                  Record<string, unknown>
                >(creds.aesKey, incomingIv, incomingCipher);
                if (cancelled) return;
                const parsed = parseRemoteProfile(
                  decryptedProfile,
                  localRef.current.progress,
                );
                const sig = profileSignature(
                  parsed.progress,
                  parsed.deletedListIds,
                );
                lastProfileCipherRef.current = incomingCipher;
                if (sig !== lastProfileSigRef.current) {
                  lastProfileSigRef.current = sig;
                  applyRemoteRef.current({
                    progress: parsed.progress,
                    deletedListIds: parsed.deletedListIds,
                  });
                  didApplyAnything = true;
                }
              } catch (e) {
                console.error('Failed to decrypt remote profile:', e);
              }
            }

            // 2. Diff listRevisions and fetch only changed/added lists
            const changedListIds: string[] = [];
            const removedListIds: string[] = [];
            for (const [id, rev] of Object.entries(incomingListRevs)) {
              if (remoteListRevsRef.current[id] !== rev) {
                changedListIds.push(id);
              }
            }
            for (const id of Object.keys(remoteListRevsRef.current)) {
              if (!(id in incomingListRevs)) {
                removedListIds.push(id);
              }
            }

            if (changedListIds.length > 0 || removedListIds.length > 0) {
              for (const remId of removedListIds) {
                remoteListsCacheRef.current.delete(remId);
                remoteListSigsRef.current.delete(remId);
              }
              await Promise.all(
                changedListIds.map(async (listId) => {
                  try {
                    const listSnap = await getDoc(
                      doc(db, 'syncVaults', creds.vaultId, 'lists', listId),
                    );
                    if (!listSnap.exists()) return;
                    const ld = listSnap.data() as Record<string, unknown>;
                    const decrypted = await decryptJsonPayload<
                      Record<string, unknown>
                    >(
                      creds.aesKey,
                      String(ld.iv || ''),
                      String(ld.ciphertext || ''),
                    );
                    const parsed = parseRemoteVocabList(decrypted);
                    if (parsed) {
                      const safeId = sanitizeFirestoreId(parsed.id, 'list');
                      remoteListsCacheRef.current.set(safeId, parsed);
                      remoteListSigsRef.current.set(safeId, listSignature(parsed));
                    }
                  } catch (e) {
                    console.warn('Failed to decrypt remote list:', listId, e);
                  }
                }),
              );
              if (cancelled) return;
              remoteListRevsRef.current = incomingListRevs;
              const nextLists = sortSyncedLists(
                Array.from(remoteListsCacheRef.current.values()),
              );
              if (nextLists.length > 0) {
                applyRemoteRef.current({lists: nextLists});
                didApplyAnything = true;
              }
            }

            // 3. Diff groupRevisions and fetch only changed/added groups
            const changedGroupIds: string[] = [];
            const removedGroupIds: string[] = [];
            for (const [id, rev] of Object.entries(incomingGroupRevs)) {
              if (remoteGroupRevsRef.current[id] !== rev) {
                changedGroupIds.push(id);
              }
            }
            for (const id of Object.keys(remoteGroupRevsRef.current)) {
              if (!(id in incomingGroupRevs)) {
                removedGroupIds.push(id);
              }
            }

            if (changedGroupIds.length > 0 || removedGroupIds.length > 0) {
              for (const remId of removedGroupIds) {
                remoteGroupsCacheRef.current.delete(remId);
                remoteGroupSigsRef.current.delete(remId);
              }
              await Promise.all(
                changedGroupIds.map(async (groupId) => {
                  try {
                    const groupSnap = await getDoc(
                      doc(db, 'syncVaults', creds.vaultId, 'groups', groupId),
                    );
                    if (!groupSnap.exists()) return;
                    const gd = groupSnap.data() as Record<string, unknown>;
                    const decrypted = await decryptJsonPayload<
                      Record<string, unknown>
                    >(
                      creds.aesKey,
                      String(gd.iv || ''),
                      String(gd.ciphertext || ''),
                    );
                    const parsed = parseRemoteVocabGroup(decrypted);
                    if (parsed) {
                      const safeId = sanitizeFirestoreId(parsed.id, 'group');
                      remoteGroupsCacheRef.current.set(safeId, parsed);
                      remoteGroupSigsRef.current.set(
                        safeId,
                        groupSignature(parsed),
                      );
                    }
                  } catch (e) {
                    console.warn('Failed to decrypt remote group:', groupId, e);
                  }
                }),
              );
              if (cancelled) return;
              remoteGroupRevsRef.current = incomingGroupRevs;
              const nextGroups = Array.from(
                remoteGroupsCacheRef.current.values(),
              ).sort((a, b) => b.createdAt - a.createdAt);
              applyRemoteRef.current({listGroups: nextGroups});
              didApplyAnything = true;
            }

            if (didApplyAnything) {
              setLastSyncedAt(Date.now());
              setStatus('synced');
            }
          },
          (err) => {
            if (isOfflineFirestoreError(err)) {
              setStatus('offline');
              return;
            }
            console.error('Vault snapshot error:', err);
            setStatus('error');
            setErrorMessage(
              'Connexion temps réel interrompue. Vérifiez votre accès internet.',
            );
          },
        );
      } catch (err) {
        if (cancelled) return;
        console.error('Vault bootstrap error:', err);
        setStatus('error');
        setErrorMessage(
          'Impossible de synchroniser avec cette clé pour le moment. Vérifiez votre connexion internet.',
        );
      }
    };

    void bootstrapVault();

    return () => {
      cancelled = true;
      resetTracking();
    };
  }, [syncKey, pushChangesToVault]);

  // Debounced outgoing sync whenever local progress/lists/groups change
  useEffect(() => {
    if (!syncKey || !readyForWritesRef.current) return;

    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
    }

    syncTimerRef.current = window.setTimeout(() => {
      void pushChangesToVault(false);
    }, 450);

    return () => {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
      }
    };
  }, [syncKey, lists, listGroups, progress, deletedListIds, pushChangesToVault]);

  // Immediate flush when the app goes to background or closes (Android / Windows)
  useEffect(() => {
    if (!syncKey) return;
    const handleVisibilityOrHide = () => {
      if (
        typeof document !== 'undefined' &&
        document.visibilityState === 'hidden'
      ) {
        if (syncTimerRef.current !== null) {
          window.clearTimeout(syncTimerRef.current);
          syncTimerRef.current = null;
        }
        void pushChangesToVault(false);
      }
    };
    const handlePageHide = () => {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
      void pushChangesToVault(false);
    };

    document.addEventListener('visibilitychange', handleVisibilityOrHide);
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityOrHide);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [syncKey, pushChangesToVault]);

  const clearCloudError = useCallback(() => {
    setErrorMessage(null);
  }, []);

  const createNewSyncKey = useCallback(async (): Promise<string> => {
    setErrorMessage(null);
    setConnecting(true);
    try {
      const freshKey = generateSecretSyncKey();
      persistSyncKey(freshKey);
      setSyncKey(freshKey);
      return freshKey;
    } finally {
      setConnecting(false);
    }
  }, []);

  const connectWithSyncKey = useCallback(
    async (rawInput: string): Promise<boolean> => {
      setErrorMessage(null);
      const parsed = parseSecretSyncKey(rawInput);
      if (!parsed) {
        setErrorMessage(
          'Clé invalide. Utilisez un QR Code LexiParcours ou une clé au format LEXI-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX.',
        );
        return false;
      }
      setConnecting(true);
      try {
        persistSyncKey(parsed);
        setSyncKey(parsed);
        return true;
      } finally {
        setConnecting(false);
      }
    },
    [],
  );

  const disconnectSync = useCallback(() => {
    setErrorMessage(null);
    persistSyncKey(null);
    setSyncKey(null);
    setStatus('disconnected');
    setLastSyncedAt(null);
  }, []);

  const syncNow = useCallback(async () => {
    if (!syncKey) return;
    await pushChangesToVault(true);
  }, [syncKey, pushChangesToVault]);

  return {
    cloudSync: {
      connected: Boolean(syncKey),
      syncKey,
      shortKeyLabel: syncKey ? maskSecretSyncKey(syncKey) : null,
      connecting,
      status,
      lastSyncedAt,
      errorMessage,
    } as CloudSyncState,
    createNewSyncKey,
    connectWithSyncKey,
    disconnectSync,
    syncNow,
    clearCloudError,
  };
}
