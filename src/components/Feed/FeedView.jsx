import React, { useState } from 'react';
import { ref, push } from 'firebase/database';
import { Sparkles, X } from 'lucide-react';
import { db } from '../../firebase';
import { compressImage, uploadMedia } from '../../utils/media';
import StoriesBar from './StoriesBar';
import PostCard from './PostCard';
import StoryViewer from './StoryViewer';
import './Feed.css';

const STORY_STICKERS = ['💖', '🌸', '✨', '🥰', '🍰', '🎧'];

const FeedView = ({
  currentUser,
  partner,
  posts,
  stories,
  partnerActiveNote,
  onSendPetalBurst,
  onOpenCreate,
  onShowToast,
}) => {
  const [viewingAuthor, setViewingAuthor] = useState(null);
  const [showAddStory, setShowAddStory] = useState(false);
  const [storyFile, setStoryFile] = useState(null);
  const [storyPreview, setStoryPreview] = useState('');
  const [storyCaption, setStoryCaption] = useState('');
  const [storySticker, setStorySticker] = useState('🌸');
  const [uploadingStory, setUploadingStory] = useState(false);

  const handleStoryFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (storyPreview) URL.revokeObjectURL(storyPreview);
    setStoryFile(file);
    setStoryPreview(URL.createObjectURL(file));
  };

  const closeAddStory = () => {
    if (storyPreview) URL.revokeObjectURL(storyPreview);
    setStoryFile(null);
    setStoryPreview('');
    setStoryCaption('');
    setShowAddStory(false);
  };

  const handlePublishStory = async () => {
    if (!storyFile || uploadingStory) return;
    setUploadingStory(true);
    try {
      const { blob } = await compressImage(storyFile, 1280, 0.8);
      const mediaUrl = await uploadMedia(blob, 'stories', 'jpg');
      const now = Date.now();
      await push(ref(db, 'stories'), {
        author: currentUser,
        mediaUrl,
        caption: storyCaption.trim(),
        sticker: storySticker,
        timestamp: now,
        expiresAt: now + 24 * 60 * 60 * 1000,
        seenByPartner: false,
      });
      closeAddStory();
      onShowToast?.('Story shared for 24 hours 🌸');
    } catch (err) {
      console.error('Story upload failed:', err);
      alert('Failed to post story.');
    } finally {
      setUploadingStory(false);
    }
  };

  const viewerStories = viewingAuthor
    ? stories.filter((s) => s.author === viewingAuthor).sort((a, b) => a.timestamp - b.timestamp)
    : [];

  return (
    <div className="feed-view soft-scroll">
      <div className="feed-header-card">
        <div className="feed-vibe-wrap">
          <h2 className="feed-vibe-title">Our Little World 🌸</h2>
          <span className="feed-vibe-sub">
            {partnerActiveNote
              ? `${partner}'s note: "${partnerActiveNote}"`
              : `Daily vibe with ${partner} • Private space for two`}
          </span>
        </div>

        <button type="button" className="petal-poke-btn" onClick={onSendPetalBurst}>
          <Sparkles size={15} />
          <span>Petal Burst</span>
        </button>
      </div>

      <StoriesBar
        currentUser={currentUser}
        partner={partner}
        stories={stories}
        onOpenStory={(author) => setViewingAuthor(author)}
        onOpenAddStory={() => setShowAddStory(true)}
      />

      <div className="feed-list">
        {posts.length === 0 ? (
          <div className="feed-empty">
            <p style={{ margin: '0 0 12px', color: 'var(--text-muted)' }}>
              No memories posted yet. Share your first photo, voice card, or Post-It!
            </p>
            <button type="button" className="btn-pink" onClick={onOpenCreate}>
              Create First Memory ✨
            </button>
          </div>
        ) : (
          posts.map((post) => (
            <PostCard key={post.id} post={post} currentUser={currentUser} />
          ))
        )}
      </div>

      {viewingAuthor && viewerStories.length > 0 && (
        <StoryViewer
          stories={viewerStories}
          currentUser={currentUser}
          onClose={() => setViewingAuthor(null)}
          onReplySent={() => onShowToast?.(`Sent reply to ${viewingAuthor}'s DM 💖`)}
        />
      )}

      {showAddStory && (
        <div className="glass-modal-backdrop" onClick={closeAddStory}>
          <div className="glass-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header-row">
              <h3>Add 24h Story ✨</h3>
              <button type="button" className="icon-circle-btn" onClick={closeAddStory}>
                <X size={18} />
              </button>
            </div>

            <label
              style={{
                display: 'block',
                padding: '16px',
                borderRadius: 16,
                border: '1.5px dashed var(--pink-soft)',
                background: 'rgba(255,255,255,0.7)',
                textAlign: 'center',
                cursor: 'pointer',
                marginBottom: 12,
              }}
            >
              <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleStoryFileChange} />
              {storyPreview ? (
                <img src={storyPreview} alt="Story preview" className="photo-preview-img" style={{ marginBottom: 0 }} />
              ) : (
                <span style={{ color: 'var(--pink-accent)', fontWeight: 600 }}>
                  📸 Choose a story photo
                </span>
              )}
            </label>

            <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginBottom: 12 }}>
              {STORY_STICKERS.map((st) => (
                <button
                  key={st}
                  type="button"
                  className={`frame-chip ${storySticker === st ? 'active' : ''}`}
                  style={{ flex: 'none', padding: '6px 10px', fontSize: '1.1rem' }}
                  onClick={() => setStorySticker(st)}
                >
                  {st}
                </button>
              ))}
            </div>

            <input
              type="text"
              className="modal-text-input"
              placeholder="Add a caption..."
              value={storyCaption}
              onChange={(e) => setStoryCaption(e.target.value)}
            />

            <button
              type="button"
              className="btn-pink"
              style={{ width: '100%' }}
              disabled={!storyFile || uploadingStory}
              onClick={handlePublishStory}
            >
              {uploadingStory ? 'Sharing...' : 'Share Story 🌸'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default FeedView;
