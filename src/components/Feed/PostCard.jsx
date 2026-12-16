import React, { useState, useRef } from 'react';
import { ref, update, push } from 'firebase/database';
import { Heart, MessageCircle, Send } from 'lucide-react';
import confetti from 'canvas-confetti';
import { db } from '../../firebase';
import AudioBubble from '../Chat/AudioBubble';

const PostCard = ({ post, currentUser }) => {
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [showHeartBurst, setShowHeartBurst] = useState(false);
  const lastTapRef = useRef(0);

  const likesObj = post.likes || {};
  const isLikedByMe = Boolean(likesObj[currentUser]);
  const likeCount = Object.values(likesObj).filter(Boolean).length;

  const commentsList = post.comments
    ? Object.entries(post.comments)
        .map(([id, val]) => ({ id, ...val }))
        .sort((a, b) => a.timestamp - b.timestamp)
    : [];

  const toggleLike = (forceLike = false) => {
    const nextVal = forceLike ? true : !isLikedByMe;
    update(ref(db, `posts/${post.id}/likes`), {
      [currentUser]: nextVal,
    }).catch(() => {});

    if (nextVal) {
      setShowHeartBurst(true);
      setTimeout(() => setShowHeartBurst(false), 820);
      try {
        confetti({
          particleCount: 22,
          spread: 55,
          origin: { y: 0.65 },
          colors: ['#ff4d88', '#ffb3c6', '#ffd6e0'],
        });
      } catch {
        // Ignore confetti errors
      }
    }
  };

  const handleStageTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      toggleLike(true);
      lastTapRef.current = 0;
    } else {
      lastTapRef.current = now;
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    try {
      await push(ref(db, `posts/${post.id}/comments`), {
        author: currentUser,
        text: commentText.trim(),
        timestamp: Date.now(),
      });
      setCommentText('');
    } catch (err) {
      console.error('Error posting comment:', err);
    }
  };

  const frameClass =
    post.frameStyle === 'polaroid'
      ? 'frame-polaroid'
      : post.frameStyle === 'blossom'
      ? 'frame-blossom'
      : 'frame-minimal';

  return (
    <article className="post-card">
      <div className="post-card-header">
        <div className="post-author-wrap">
          <div className="post-avatar">{post.author.charAt(0)}</div>
          <div>
            <div className="post-author-name">{post.author}</div>
            <div className="post-time">
              {new Date(post.timestamp).toLocaleDateString([], {
                month: 'short',
                day: 'numeric',
              })}{' '}
              at{' '}
              {new Date(post.timestamp).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </div>
          </div>
        </div>

        {post.mood && <span className="post-mood-tag">{post.mood}</span>}
      </div>

      <div className="post-media-stage" onClick={handleStageTap}>
        {showHeartBurst && <span className="post-heart-burst">💖</span>}

        {post.type === 'photo' && (
          <div className={frameClass}>
            <img src={post.mediaUrl} alt={post.caption || 'Memory'} />
            {post.frameStyle === 'polaroid' && post.caption && (
              <p className="polaroid-caption">{post.caption}</p>
            )}
          </div>
        )}

        {post.type === 'audio_card' && (
          <div className="audio-memory-card" onClick={(e) => e.stopPropagation()}>
            <div className="audio-memory-title">
              🎙️ Voice Memory {post.mood ? `• ${post.mood}` : ''}
            </div>
            <AudioBubble
              src={post.mediaUrl}
              duration={post.duration || 0}
              waveform={post.waveform || []}
              variant="received"
            />
          </div>
        )}

        {post.type === 'postit' && (
          <div className={`postit-display-card ${post.frameStyle || ''}`}>
            <div className="postit-handwriting">{post.caption}</div>
          </div>
        )}
      </div>

      <div className="post-actions-bar">
        <button
          type="button"
          className={`post-action-btn ${isLikedByMe ? 'liked' : ''}`}
          onClick={() => toggleLike(false)}
        >
          <Heart size={19} fill={isLikedByMe ? '#ff4d88' : 'none'} />
          <span>{likeCount}</span>
        </button>

        <button
          type="button"
          className="post-action-btn"
          onClick={() => setShowComments((s) => !s)}
        >
          <MessageCircle size={19} />
          <span>{commentsList.length}</span>
        </button>
      </div>

      {post.caption &&
        post.type !== 'postit' &&
        !(post.type === 'photo' && post.frameStyle === 'polaroid') && (
          <p className="post-caption-line">
            <strong>{post.author}</strong> {post.caption}
          </p>
        )}

      {showComments && (
        <div className="comments-drawer">
          {commentsList.map((c) => (
            <div key={c.id} className="comment-row">
              <strong>{c.author}</strong> {c.text}
            </div>
          ))}

          <form className="comment-form" onSubmit={handleAddComment}>
            <input
              type="text"
              className="comment-input"
              placeholder="Write a sweet comment..."
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
            />
            <button type="submit" className="icon-circle-btn" style={{ width: 34, height: 34 }}>
              <Send size={14} />
            </button>
          </form>
        </div>
      )}
    </article>
  );
};

export default PostCard;
