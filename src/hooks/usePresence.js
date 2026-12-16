import { useState, useEffect, useRef, useCallback } from 'react';
import { ref, onValue, update, onDisconnect, serverTimestamp } from 'firebase/database';
import { db } from '../firebase';

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

export function usePresence(currentUser) {
  const partner = currentUser === 'Sharan' ? 'Bhavika' : 'Sharan';

  const [myPresence, setMyPresence] = useState({
    status: 'online',
    lastChanged: Date.now(),
    typing: false,
    note: '',
    noteUpdatedAt: 0,
  });

  const [partnerPresence, setPartnerPresence] = useState({
    status: 'offline',
    lastChanged: Date.now(),
    typing: false,
    note: '',
    noteUpdatedAt: 0,
  });

  const typingTimeoutRef = useRef(null);

  // Track own online/offline presence via .info/connected
  useEffect(() => {
    if (!currentUser) return;

    const connectedRef = ref(db, '.info/connected');
    const myRef = ref(db, `presence/${currentUser}`);

    const unsubConn = onValue(connectedRef, (snap) => {
      if (snap.val() === true) {
        update(myRef, {
          status: 'online',
          lastChanged: serverTimestamp(),
          typing: false,
        }).catch(() => {});

        onDisconnect(myRef)
          .update({
            status: 'offline',
            lastChanged: serverTimestamp(),
            typing: false,
          })
          .catch(() => {});
      }
    });

    const unsubMe = onValue(myRef, (snap) => {
      if (snap.exists()) {
        setMyPresence((prev) => ({ ...prev, ...snap.val() }));
      }
    });

    return () => {
      unsubConn();
      unsubMe();
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      update(myRef, {
        status: 'offline',
        lastChanged: serverTimestamp(),
        typing: false,
      }).catch(() => {});
    };
  }, [currentUser]);

  // Listen to partner presence
  useEffect(() => {
    if (!currentUser) return;
    const partnerRef = ref(db, `presence/${partner}`);
    const unsubPartner = onValue(partnerRef, (snap) => {
      if (snap.exists()) {
        setPartnerPresence({
          status: 'offline',
          lastChanged: Date.now(),
          typing: false,
          note: '',
          noteUpdatedAt: 0,
          ...snap.val(),
        });
      } else {
        setPartnerPresence({
          status: 'offline',
          lastChanged: Date.now(),
          typing: false,
          note: '',
          noteUpdatedAt: 0,
        });
      }
    });
    return () => unsubPartner();
  }, [currentUser, partner]);

  // Debounced typing flag
  const setTyping = useCallback(
    (isTyping) => {
      if (!currentUser) return;
      const myRef = ref(db, `presence/${currentUser}`);

      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }

      update(myRef, { typing: Boolean(isTyping) }).catch(() => {});

      if (isTyping) {
        typingTimeoutRef.current = setTimeout(() => {
          update(myRef, { typing: false }).catch(() => {});
        }, 2800);
      }
    },
    [currentUser]
  );

  // Update 24h IG-style status note
  const updateNote = useCallback(
    (noteText) => {
      if (!currentUser) return Promise.resolve();
      const myRef = ref(db, `presence/${currentUser}`);
      const trimmed = (noteText || '').trim();
      return update(myRef, {
        note: trimmed,
        noteUpdatedAt: trimmed ? Date.now() : 0,
      });
    },
    [currentUser]
  );

  const getActiveNote = (presenceObj) => {
    if (!presenceObj?.note || !presenceObj?.noteUpdatedAt) return '';
    if (Date.now() - presenceObj.noteUpdatedAt > TWENTY_FOUR_HOURS_MS) return '';
    return presenceObj.note;
  };

  return {
    partner,
    myPresence,
    partnerPresence,
    myActiveNote: getActiveNote(myPresence),
    partnerActiveNote: getActiveNote(partnerPresence),
    setTyping,
    updateNote,
  };
}
