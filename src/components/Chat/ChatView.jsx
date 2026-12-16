import React, { useState, useEffect, useRef } from 'react';
import { ref, push, update } from 'firebase/database';
import { Phone, Video, Sparkles, X, Edit3 } from 'lucide-react';
import { db } from '../../firebase';
import MessageBubble from './MessageBubble';
import ChatInput from './ChatInput';
import './Chat.css';

function formatLastSeen(timestamp) {
  if (!timestamp) return 'Offline';
  const date = new Date(timestamp);
  const now = new Date();
  const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (date.toDateString() === now.toDateString()) {
    return `Last seen today at ${timeStr}`;
  }
  const dateStr = date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  return `Last seen ${dateStr} at ${timeStr}`;
}

const ChatView = ({
  currentUser,
  partner,
  thoughts,
  partnerPresence,
  myActiveNote,
  partnerActiveNote,
  onSetTyping,
  onUpdateNote,
  onStartCall,
  onSendPetalBurst,
  partnerHasUnseenStory,
  onOpenPartnerStory,
}) => {
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [lightboxMsg, setLightboxMsg] = useState(null);
  const [editingNote, setEditingNote] = useState(false);
  const [noteInput, setNoteInput] = useState('');

  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [thoughts.length, partnerPresence?.typing]);

  // Mark partner's messages as seen when viewing DMs
  useEffect(() => {
    if (!currentUser || thoughts.length === 0) return;
    const unread = thoughts.filter((m) => m.author === partner && !m.isSeen);
    unread.forEach((msg) => {
      update(ref(db, `thoughts/${msg.id}`), { isSeen: true }).catch(() => {});
    });
  }, [thoughts, currentUser, partner]);

  const buildReplyPayload = () => {
    if (!replyTo) return null;
    let preview = replyTo.text || '';
    if (replyTo.type === 'image') preview = replyTo.viewOnce ? '🌸 View-once photo' : '📷 Photo';
    if (replyTo.type === 'audio') preview = '🎤 Voice note';
    if (replyTo.type === 'postit') preview = `📌 ${replyTo.text}`;
    return {
      id: replyTo.id,
      author: replyTo.author,
      preview: preview.slice(0, 60),
    };
  };

  const handleSendMessage = (text) => {
    const payload = {
      type: 'text',
      text,
      author: currentUser,
      timestamp: Date.now(),
      isSeen: false,
      isEdited: false,
    };
    const replyData = buildReplyPayload();
    if (replyData) payload.replyTo = replyData;

    push(ref(db, 'thoughts'), payload)
      .then(() => setReplyTo(null))
      .catch((err) => {
        console.error('Error sending message:', err);
        alert('Failed to send message.');
      });
  };

  const handleSendPhoto = async ({ mediaUrl, caption, viewOnce }) => {
    const payload = {
      type: 'image',
      mediaUrl,
      text: caption || '',
      viewOnce: Boolean(viewOnce),
      viewedByPartner: false,
      author: currentUser,
      timestamp: Date.now(),
      isSeen: false,
      isEdited: false,
    };
    const replyData = buildReplyPayload();
    if (replyData) payload.replyTo = replyData;

    await push(ref(db, 'thoughts'), payload);
    setReplyTo(null);
  };

  const handleSendVoice = async ({ mediaUrl, duration, waveform }) => {
    const payload = {
      type: 'audio',
      mediaUrl,
      duration,
      waveform,
      author: currentUser,
      timestamp: Date.now(),
      isSeen: false,
      isEdited: false,
    };
    const replyData = buildReplyPayload();
    if (replyData) payload.replyTo = replyData;

    await push(ref(db, 'thoughts'), payload);
    setReplyTo(null);
  };

  const handleReact = (msgId, emoji) => {
    const target = thoughts.find((m) => m.id === msgId);
    const existing = target?.reactions?.[currentUser];
    const nextVal = existing === emoji ? null : emoji;
    update(ref(db, `thoughts/${msgId}/reactions`), {
      [currentUser]: nextVal,
    }).catch(() => {});
  };

  const handleStartEdit = (msg) => {
    setEditingId(msg.id);
    setEditText(msg.text || '');
  };

  const handleSaveEdit = (id) => {
    if (!editText.trim()) return;
    update(ref(db, `thoughts/${id}`), {
      text: editText.trim(),
      isEdited: true,
    })
      .then(() => {
        setEditingId(null);
        setEditText('');
      })
      .catch(() => alert('Failed to update message.'));
  };

  const handleCloseLightbox = () => {
    if (lightboxMsg?.viewOnce && lightboxMsg.author !== currentUser && !lightboxMsg.viewedByPartner) {
      update(ref(db, `thoughts/${lightboxMsg.id}`), { viewedByPartner: true }).catch(() => {});
    }
    setLightboxMsg(null);
  };

  const handleSaveNote = async (e) => {
    e.preventDefault();
    await onUpdateNote(noteInput);
    setEditingNote(false);
  };

  return (
    <div className="chat-view">
      {/* Chat Header */}
      <div className="chat-header">
        <div className="chat-partner-info">
          <button
            type="button"
            className={`chat-avatar-btn ${partnerHasUnseenStory ? 'has-story' : ''}`}
            onClick={() => partnerHasUnseenStory && onOpenPartnerStory()}
            title={partnerHasUnseenStory ? `View ${partner}'s story` : partner}
          >
            <div className="chat-profile-pic">{partner.charAt(0)}</div>
          </button>

          <div className="chat-partner-text">
            <h2 className="chat-partner-name">{partner}</h2>
            <div className="chat-partner-status">
              {partnerPresence?.typing ? (
                <span className="typing-status-label">typing...</span>
              ) : partnerPresence?.status === 'online' ? (
                <>
                  <span className="status-dot" />
                  <span>Online</span>
                </>
              ) : (
                <>
                  <span className="status-dot offline" />
                  <span className="last-seen-text">{formatLastSeen(partnerPresence?.lastChanged)}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="chat-header-actions">
          <button
            type="button"
            className="icon-circle-btn"
            onClick={onSendPetalBurst}
            title={`Send petal burst to ${partner}`}
          >
            <Sparkles size={17} />
          </button>
          <button
            type="button"
            className="icon-circle-btn"
            onClick={() => onStartCall('audio')}
            title="Audio Call"
          >
            <Phone size={17} />
          </button>
          <button
            type="button"
            className="icon-circle-btn accent"
            onClick={() => onStartCall('video')}
            title="Video Call"
          >
            <Video size={17} />
          </button>
        </div>
      </div>

      {/* IG-style 24h Notes Bar */}
      <div className="notes-bar">
        <button
          type="button"
          className="note-pill mine"
          onClick={() => {
            setNoteInput(myActiveNote || '');
            setEditingNote(true);
          }}
        >
          <span className="note-pill-avatar">{currentUser.charAt(0)}</span>
          <span className="note-pill-body">
            <strong>{myActiveNote ? 'Your note:' : 'Share a note...'}</strong>{' '}
            <span>{myActiveNote || 'What are you up to? 💭'}</span>
          </span>
          <Edit3 size={13} className="note-edit-icon" />
        </button>

        <div className="note-pill partner">
          <span className="note-pill-avatar">{partner.charAt(0)}</span>
          <span className="note-pill-body">
            <strong>{partner}:</strong>{' '}
            <span>{partnerActiveNote || 'No note yet 🌸'}</span>
          </span>
        </div>
      </div>

      {/* Messages */}
      <div className="chat-messages-container soft-scroll">
        {thoughts.length === 0 && (
          <div className="chat-empty-state">
            <span>🌸</span>
            <p>Say hi to {partner} — send a note, photo, or voice message!</p>
          </div>
        )}

        {thoughts.map((msg, idx) => {
          const isSentByMe = msg.author === currentUser;
          const prevMsg = idx > 0 ? thoughts[idx - 1] : null;
          const isClustered = Boolean(prevMsg && prevMsg.author === msg.author);

          return (
            <MessageBubble
              key={msg.id}
              msg={msg}
              isSentByMe={isSentByMe}
              isClustered={isClustered}
              currentUser={currentUser}
              onReact={handleReact}
              onReply={(m) => setReplyTo(m)}
              onStartEdit={handleStartEdit}
              isEditing={editingId === msg.id}
              editText={editText}
              onChangeEditText={setEditText}
              onSaveEdit={handleSaveEdit}
              onCancelEdit={() => {
                setEditingId(null);
                setEditText('');
              }}
              onOpenImage={(m) => setLightboxMsg(m)}
            />
          );
        })}

        {partnerPresence?.typing && (
          <div className="message-wrapper received">
            <div className="message-bubble typing-bubble">
              <span className="typing-dot" />
              <span className="typing-dot" />
              <span className="typing-dot" />
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <ChatInput
        onSendMessage={handleSendMessage}
        onSendPhoto={handleSendPhoto}
        onSendVoice={handleSendVoice}
        onTyping={onSetTyping}
        replyTo={replyTo}
        onCancelReply={() => setReplyTo(null)}
      />

      {/* Lightbox Modal */}
      {lightboxMsg && (
        <div className="glass-modal-backdrop" onClick={handleCloseLightbox}>
          <div className="lightbox-card" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="lightbox-close" onClick={handleCloseLightbox}>
              <X size={20} />
            </button>
            {lightboxMsg.viewOnce && (
              <div className="lightbox-view-once-badge">🌸 View-once photo — closes forever after viewing</div>
            )}
            <img src={lightboxMsg.mediaUrl} alt="Full size" className="lightbox-img" />
            {lightboxMsg.text && <p className="lightbox-caption">{lightboxMsg.text}</p>}
          </div>
        </div>
      )}

      {/* Edit 24h Note Modal */}
      {editingNote && (
        <div className="glass-modal-backdrop" onClick={() => setEditingNote(false)}>
          <form className="glass-modal-card" onClick={(e) => e.stopPropagation()} onSubmit={handleSaveNote}>
            <div className="modal-header-row">
              <h3>Your 24h Note 💭</h3>
              <button type="button" className="icon-circle-btn" onClick={() => setEditingNote(false)}>
                <X size={18} />
              </button>
            </div>
            <input
              type="text"
              maxLength={60}
              className="modal-text-input"
              placeholder="Listening to music, missing you... 🎧"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              autoFocus
            />
            <div className="modal-actions-row">
              {myActiveNote && (
                <button
                  type="button"
                  className="btn-glass"
                  onClick={async () => {
                    await onUpdateNote('');
                    setEditingNote(false);
                  }}
                >
                  Clear Note
                </button>
              )}
              <button type="submit" className="btn-pink">
                Share Note
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default ChatView;
