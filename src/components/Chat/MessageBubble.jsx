import React, { useState, useRef } from 'react';
import { Reply, Pencil, Smile, Eye, Lock } from 'lucide-react';
import AudioBubble from './AudioBubble';

const QUICK_REACTIONS = ['❤️', '😂', '🥺', '🔥', '🌸'];

const MessageBubble = ({
  msg,
  isSentByMe,
  isClustered,
  currentUser,
  onReact,
  onReply,
  onStartEdit,
  isEditing,
  editText,
  onChangeEditText,
  onSaveEdit,
  onCancelEdit,
  onOpenImage,
}) => {
  const [showTray, setShowTray] = useState(false);
  const [heartPop, setHeartPop] = useState(false);
  const lastTapRef = useRef(0);
  const longPressRef = useRef(null);

  const handleDoubleTapOrClick = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      onReact(msg.id, '💖');
      setHeartPop(true);
      setTimeout(() => setHeartPop(false), 700);
      lastTapRef.current = 0;
    } else {
      lastTapRef.current = now;
    }
  };

  const handleTouchStart = () => {
    longPressRef.current = setTimeout(() => {
      setShowTray(true);
    }, 450);
  };

  const handleTouchEnd = () => {
    if (longPressRef.current) {
      clearTimeout(longPressRef.current);
      longPressRef.current = null;
    }
  };

  const reactions = msg.reactions || {};
  const reactionEntries = Object.entries(reactions).filter(([, emoji]) => Boolean(emoji));

  const renderContent = () => {
    if (isEditing) {
      return (
        <div className="edit-message-input-container" onClick={(e) => e.stopPropagation()}>
          <textarea
            className="edit-message-textarea"
            value={editText}
            onChange={(e) => onChangeEditText(e.target.value)}
            rows={2}
            autoFocus
          />
          <div className="edit-actions">
            <button type="button" className="edit-action-btn cancel" onClick={onCancelEdit}>
              Cancel
            </button>
            <button type="button" className="edit-action-btn save" onClick={() => onSaveEdit(msg.id)}>
              Save
            </button>
          </div>
        </div>
      );
    }

    if (msg.type === 'image') {
      if (msg.viewOnce) {
        if (isSentByMe) {
          return (
            <div className="view-once-pill sent">
              {msg.viewedByPartner ? <Lock size={14} /> : <Eye size={14} />}
              <span>{msg.viewedByPartner ? 'Opened' : 'View-once photo sent'}</span>
            </div>
          );
        }

        if (msg.viewedByPartner) {
          return (
            <div className="view-once-pill opened">
              <Lock size={14} />
              <span>Opened</span>
            </div>
          );
        }

        return (
          <button
            type="button"
            className="view-once-pill tap-to-view"
            onClick={(e) => {
              e.stopPropagation();
              onOpenImage(msg);
            }}
          >
            <span>🌸 Tap to view photo</span>
          </button>
        );
      }

      return (
        <div className="chat-image-wrap">
          <img
            src={msg.mediaUrl}
            alt={msg.text || 'Shared photo'}
            className="chat-image-thumb"
            onClick={(e) => {
              e.stopPropagation();
              onOpenImage(msg);
            }}
          />
          {msg.text && <p className="chat-image-caption">{msg.text}</p>}
        </div>
      );
    }

    if (msg.type === 'audio') {
      return (
        <AudioBubble
          src={msg.mediaUrl}
          duration={msg.duration || 0}
          waveform={msg.waveform || []}
          variant={isSentByMe ? 'sent' : 'received'}
        />
      );
    }

    if (msg.type === 'postit') {
      return (
        <div className="chat-postit-card">
          <div className="chat-postit-pin">📌 Note</div>
          <div className="chat-postit-text">{msg.text}</div>
        </div>
      );
    }

    return <span>{msg.text}</span>;
  };

  return (
    <div
      className={`message-wrapper ${isSentByMe ? 'sent' : 'received'} ${isClustered ? 'clustered' : ''}`}
      onMouseLeave={() => setShowTray(false)}
    >
      {/* Floating heart burst on double tap */}
      {heartPop && <div className="double-tap-heart">💖</div>}

      {/* Hover / Tap Action Controls */}
      {!isEditing && (
        <div className={`bubble-actions-bar ${isSentByMe ? 'left' : 'right'}`}>
          <button
            type="button"
            className="bubble-mini-btn"
            onClick={() => setShowTray((s) => !s)}
            title="React"
          >
            <Smile size={14} />
          </button>
          <button
            type="button"
            className="bubble-mini-btn"
            onClick={() => onReply(msg)}
            title="Reply"
          >
            <Reply size={14} />
          </button>
          {isSentByMe && (!msg.type || msg.type === 'text') && (
            <button
              type="button"
              className="bubble-mini-btn"
              onClick={() => onStartEdit(msg)}
              title="Edit message"
            >
              <Pencil size={13} />
            </button>
          )}
        </div>
      )}

      {/* Reaction Tray */}
      {showTray && (
        <div className={`reaction-tray ${isSentByMe ? 'right' : 'left'}`}>
          {QUICK_REACTIONS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              className={`reaction-tray-btn ${reactions[currentUser] === emoji ? 'selected' : ''}`}
              onClick={() => {
                onReact(msg.id, emoji);
                setShowTray(false);
              }}
            >
              {emoji}
            </button>
          ))}
        </div>
      )}

      {/* Bubble */}
      <div
        className={`message-bubble ${msg.type === 'image' && !msg.viewOnce ? 'media-bubble' : ''}`}
        onClick={handleDoubleTapOrClick}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {msg.replyTo && (
          <div className="reply-quote-box">
            <span className="reply-quote-author">{msg.replyTo.author}</span>
            <span className="reply-quote-preview">{msg.replyTo.preview}</span>
          </div>
        )}
        {renderContent()}
      </div>

      {/* Reactions Pill */}
      {reactionEntries.length > 0 && (
        <div className="message-reactions-pill">
          {reactionEntries.map(([who, emoji]) => (
            <button
              key={who}
              type="button"
              className="reaction-chip"
              title={`${who} reacted ${emoji}`}
              onClick={() => {
                if (who === currentUser) onReact(msg.id, emoji);
              }}
            >
              <span>{emoji}</span>
            </button>
          ))}
        </div>
      )}

      {/* Meta */}
      <div className="message-meta">
        {msg.isEdited && <span className="edited-tag">(edited)</span>}
        <span>
          {new Date(msg.timestamp).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </span>
        {isSentByMe && (
          <span className="seen-receipt">{msg.isSeen ? '✓✓ Seen' : '✓ Sent'}</span>
        )}
      </div>
    </div>
  );
};

export default MessageBubble;
