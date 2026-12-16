import React, { useState, useEffect } from 'react';
import { ref, update, push } from 'firebase/database';
import { X, Send } from 'lucide-react';
import { db } from '../../firebase';

const STORY_DURATION_MS = 5000;

const StoryViewer = ({ stories, currentUser, onClose, onReplySent }) => {
  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [replyText, setReplyText] = useState('');

  const currentStory = stories[index];

  // Mark seenByPartner when partner views
  useEffect(() => {
    if (!currentStory) return;
    if (currentStory.author !== currentUser && !currentStory.seenByPartner) {
      update(ref(db, `stories/${currentStory.id}`), { seenByPartner: true }).catch(() => {});
    }
  }, [currentStory, currentUser]);

  // 5-second auto-advance progress bar
  useEffect(() => {
    if (!currentStory) return;
    setProgress(0);
    const start = Date.now();
    const interval = setInterval(() => {
      const pct = Math.min(100, ((Date.now() - start) / STORY_DURATION_MS) * 100);
      setProgress(pct);
      if (pct >= 100) {
        clearInterval(interval);
        if (index < stories.length - 1) {
          setIndex((i) => i + 1);
        } else {
          onClose();
        }
      }
    }, 60);

    return () => clearInterval(interval);
  }, [index, stories.length, currentStory, onClose]);

  if (!currentStory) return null;

  const handleSendQuickReply = async (e) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    try {
      await push(ref(db, 'thoughts'), {
        type: 'text',
        text: replyText.trim(),
        author: currentUser,
        timestamp: Date.now(),
        isSeen: false,
        isEdited: false,
        replyTo: {
          id: currentStory.id,
          author: currentStory.author,
          preview: `✨ Replied to story${currentStory.caption ? `: ${currentStory.caption}` : ''}`,
        },
      });
      setReplyText('');
      onReplySent?.();
    } catch (err) {
      console.error('Story reply failed:', err);
    }
  };

  const handleTapZone = (dir) => {
    if (dir === 'prev') {
      if (index > 0) setIndex((i) => i - 1);
    } else if (index < stories.length - 1) {
      setIndex((i) => i + 1);
    } else {
      onClose();
    }
  };

  return (
    <div className="story-viewer-backdrop" onClick={onClose}>
      <div className="story-viewer-card" onClick={(e) => e.stopPropagation()}>
        <img src={currentStory.mediaUrl} alt="Story" className="story-bg-img" />

        <div className="story-top-overlay">
          <div className="story-progress-row">
            {stories.map((s, idx) => (
              <div key={s.id} className="story-progress-track">
                <div
                  className="story-progress-fill"
                  style={{
                    width:
                      idx < index ? '100%' : idx === index ? `${progress}%` : '0%',
                  }}
                />
              </div>
            ))}
          </div>

          <div className="story-author-row">
            <div className="story-author-meta">
              <div className="post-avatar" style={{ width: 30, height: 30, fontSize: '0.85rem' }}>
                {currentStory.author.charAt(0)}
              </div>
              <span>{currentStory.author}</span>
              <span style={{ opacity: 0.75, fontSize: '0.75rem' }}>
                {new Date(currentStory.timestamp).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>

            <button
              type="button"
              className="icon-circle-btn"
              style={{ width: 32, height: 32 }}
              onClick={onClose}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="story-tap-zones">
          <div onClick={() => handleTapZone('prev')} />
          <div onClick={() => handleTapZone('next')} />
        </div>

        <div className="story-bottom-overlay">
          {(currentStory.sticker || currentStory.caption) && (
            <div className="story-caption-pill">
              {currentStory.sticker && <span style={{ marginRight: 6 }}>{currentStory.sticker}</span>}
              {currentStory.caption}
            </div>
          )}

          {currentStory.author !== currentUser && (
            <form className="story-reply-form" onSubmit={handleSendQuickReply}>
              <input
                type="text"
                className="story-reply-input"
                placeholder={`Reply to ${currentStory.author}'s story...`}
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
              />
              <button type="submit" className="icon-circle-btn" title="Send to DM">
                <Send size={16} />
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default StoryViewer;
