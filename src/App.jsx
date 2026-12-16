import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ref, onValue, set } from 'firebase/database';
import confetti from 'canvas-confetti';
import { db } from './firebase';
import Petals from './components/Petals';
import PinGate, {
  clearSavedAuth,
  setSavedSessionUser,
} from './components/PinGate';
import NavBar from './components/NavBar';
import ChatView from './components/Chat/ChatView';
import FeedView from './components/Feed/FeedView';
import CreatePostModal from './components/Feed/CreatePostModal';
import StoryViewer from './components/Feed/StoryViewer';
import UsProfileView from './components/Profile/UsProfileView';
import IncomingCallModal from './components/Call/IncomingCallModal';
import ActiveCallOverlay from './components/Call/ActiveCallOverlay';
import { usePresence } from './hooks/usePresence';
import { useWebRTC } from './hooks/useWebRTC';

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [activeTab, setActiveTab] = useState('feed'); // feed | dms | us
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [petalsEnabled, setPetalsEnabled] = useState(true);
  const [burstTrigger, setBurstTrigger] = useState(0);
  const [toastMsg, setToastMsg] = useState('');

  // Shared Firebase Data
  const [thoughts, setThoughts] = useState([]);
  const [posts, setPosts] = useState([]);
  const [stories, setStories] = useState([]);
  const [anniversaryDate, setAnniversaryDate] = useState('2024-06-14');
  const [partnerStoryOpen, setPartnerStoryOpen] = useState(false);

  const lastPokeTsRef = useRef(0);
  const toastTimerRef = useRef(null);

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(''), 3200);
  }, []);

  const {
    partner,
    partnerPresence,
    myActiveNote,
    partnerActiveNote,
    setTyping,
    updateNote,
  } = usePresence(currentUser);

  const {
    activeCall,
    callState,
    localStream,
    remoteStream,
    isMuted,
    isCameraOff,
    elapsedSeconds,
    floatingHearts,
    callError,
    clearCallError,
    startCall,
    acceptCall,
    declineCall,
    endCall,
    toggleMute,
    toggleCamera,
    flipCamera,
    sendCallReaction,
  } = useWebRTC(currentUser, partner);

  useEffect(() => {
    if (callError) {
      showToast(callError);
      clearCallError();
    }
  }, [callError, clearCallError, showToast]);

  // Listen to thoughts (DMs)
  useEffect(() => {
    if (!currentUser) return;
    const unsub = onValue(ref(db, 'thoughts'), (snap) => {
      const val = snap.val();
      if (!val) {
        setThoughts([]);
        return;
      }
      const now = Date.now();
      const list = Object.entries(val)
        .map(([id, data]) => ({ id, ...data }))
        .filter((m) => now - (m.timestamp || 0) <= THIRTY_DAYS_MS)
        .sort((a, b) => a.timestamp - b.timestamp);
      setThoughts(list);
    });
    return () => unsub();
  }, [currentUser]);

  // Listen to posts (Feed)
  useEffect(() => {
    if (!currentUser) return;
    const unsub = onValue(ref(db, 'posts'), (snap) => {
      const val = snap.val();
      if (!val) {
        setPosts([]);
        return;
      }
      const list = Object.entries(val)
        .map(([id, data]) => ({ id, ...data }))
        .sort((a, b) => b.timestamp - a.timestamp);
      setPosts(list);
    });
    return () => unsub();
  }, [currentUser]);

  // Listen to 24h stories
  useEffect(() => {
    if (!currentUser) return;
    const unsub = onValue(ref(db, 'stories'), (snap) => {
      const val = snap.val();
      if (!val) {
        setStories([]);
        return;
      }
      const now = Date.now();
      const active = Object.entries(val)
        .map(([id, data]) => ({ id, ...data }))
        .filter((s) => (s.expiresAt || s.timestamp + 86400000) > now)
        .sort((a, b) => a.timestamp - b.timestamp);
      setStories(active);
    });
    return () => unsub();
  }, [currentUser]);

  // Listen to config (anniversaryDate)
  useEffect(() => {
    if (!currentUser) return;
    const unsub = onValue(ref(db, 'config/anniversaryDate'), (snap) => {
      if (snap.exists() && snap.val()) {
        setAnniversaryDate(snap.val());
      }
    });
    return () => unsub();
  }, [currentUser]);

  // Listen globally to pokes/latest for real-time petal bursts
  useEffect(() => {
    if (!currentUser) return;
    const unsub = onValue(ref(db, 'pokes/latest'), (snap) => {
      const val = snap.val();
      if (!val || !val.timestamp) return;
      if (lastPokeTsRef.current === 0) {
        lastPokeTsRef.current = val.timestamp;
        return;
      }
      if (val.timestamp > lastPokeTsRef.current && Date.now() - val.timestamp < 15000) {
        lastPokeTsRef.current = val.timestamp;
        setBurstTrigger((n) => n + 1);
        try {
          confetti({
            particleCount: 36,
            spread: 80,
            origin: { y: 0.3 },
            colors: ['#ffb3c6', '#ff4d88', '#ffd6e0', '#ffc2d1'],
          });
        } catch {
          // Ignore
        }
        if (val.from !== currentUser) {
          showToast(`🌸 ${val.from} sent you a cherry blossom burst!`);
        }
      }
    });
    return () => unsub();
  }, [currentUser, showToast]);

  const handleSendPetalBurst = () => {
    setBurstTrigger((n) => n + 1);
    set(ref(db, 'pokes/latest'), {
      from: currentUser,
      type: 'petal_burst',
      timestamp: Date.now(),
    }).catch(() => {});
    showToast(`Sent a petal burst to ${partner} 🌸`);
  };

  const handleSwitchUser = () => {
    const next = currentUser === 'Sharan' ? 'Bhavika' : 'Sharan';
    setSavedSessionUser(next);
    setCurrentUser(next);
    showToast(`Switched to ${next} ✨`);
  };

  const handleLockApp = () => {
    clearSavedAuth();
    setCurrentUser(null);
  };

  const partnerStories = stories.filter((s) => s.author === partner);
  const partnerHasUnseenStory = partnerStories.some((s) => !s.seenByPartner);

  const hasUnreadDMs =
    Boolean(currentUser) &&
    activeTab !== 'dms' &&
    thoughts.some((m) => m.author === partner && !m.isSeen);

  const isVideoCallActive =
    (callState === 'calling' || callState === 'connected') &&
    activeCall?.mode === 'video';

  return (
    <div className="app-root">
      <Petals
        paused={!petalsEnabled || isVideoCallActive}
        burstTrigger={burstTrigger}
      />

      {toastMsg && (
        <div className="blossom-toast" role="status">
          <span>{toastMsg}</span>
        </div>
      )}

      {!currentUser ? (
        <PinGate onUnlock={(user) => setCurrentUser(user)} />
      ) : (
        <div className="app-shell">
          <NavBar
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            onOpenCreate={() => setShowCreateModal(true)}
            currentUser={currentUser}
            hasUnreadDMs={hasUnreadDMs}
          />

          <main className="shell-content">
            {activeTab === 'feed' && (
              <FeedView
                currentUser={currentUser}
                partner={partner}
                posts={posts}
                stories={stories}
                partnerActiveNote={partnerActiveNote}
                onSendPetalBurst={handleSendPetalBurst}
                onOpenCreate={() => setShowCreateModal(true)}
                onShowToast={showToast}
              />
            )}

            {activeTab === 'dms' && (
              <ChatView
                currentUser={currentUser}
                partner={partner}
                thoughts={thoughts}
                partnerPresence={partnerPresence}
                myActiveNote={myActiveNote}
                partnerActiveNote={partnerActiveNote}
                onSetTyping={setTyping}
                onUpdateNote={updateNote}
                onStartCall={startCall}
                onSendPetalBurst={handleSendPetalBurst}
                partnerHasUnseenStory={partnerHasUnseenStory}
                onOpenPartnerStory={() => setPartnerStoryOpen(true)}
              />
            )}

            {activeTab === 'us' && (
              <UsProfileView
                currentUser={currentUser}
                partner={partner}
                posts={posts}
                thoughts={thoughts}
                anniversaryDate={anniversaryDate}
                petalsEnabled={petalsEnabled}
                onTogglePetals={() => setPetalsEnabled((p) => !p)}
                onSwitchUser={handleSwitchUser}
                onLockApp={handleLockApp}
                onShowToast={showToast}
              />
            )}
          </main>
        </div>
      )}

      {showCreateModal && currentUser && (
        <CreatePostModal
          currentUser={currentUser}
          onClose={() => setShowCreateModal(false)}
          onCreated={() => showToast('Shared to our space 🌸')}
        />
      )}

      {partnerStoryOpen && partnerStories.length > 0 && (
        <StoryViewer
          stories={partnerStories}
          currentUser={currentUser}
          onClose={() => setPartnerStoryOpen(false)}
          onReplySent={() => showToast(`Sent reply to ${partner}'s DM 💖`)}
        />
      )}

      {callState === 'incoming' && activeCall && (
        <IncomingCallModal
          caller={activeCall.caller}
          mode={activeCall.mode}
          onAccept={acceptCall}
          onDecline={declineCall}
        />
      )}

      {(callState === 'calling' || callState === 'connected') && activeCall && (
        <ActiveCallOverlay
          partner={partner}
          mode={activeCall.mode}
          callState={callState}
          localStream={localStream}
          remoteStream={remoteStream}
          isMuted={isMuted}
          isCameraOff={isCameraOff}
          elapsedSeconds={elapsedSeconds}
          floatingHearts={floatingHearts}
          onToggleMute={toggleMute}
          onToggleCamera={toggleCamera}
          onFlipCamera={flipCamera}
          onSendHeart={sendCallReaction}
          onEndCall={endCall}
        />
      )}
    </div>
  );
}
