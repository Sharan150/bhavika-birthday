import React, { useState, useRef } from 'react';
import { ref, push } from 'firebase/database';
import { Image as ImageIcon, Mic, StickyNote, X, Download, Square } from 'lucide-react';
import html2canvas from 'html2canvas';
import { db } from '../../firebase';
import { compressImage, uploadMedia } from '../../utils/media';
import { useAudioRecorder } from '../../hooks/useAudioRecorder';
import AudioBubble from '../Chat/AudioBubble';

const MOOD_TAGS = ['🌸 Feeling cute', '💖 Missing you', '☕ Cozy vibes', '✨ Happy memory', '🎧 Music mood'];
const NOTE_THEMES = [
  { id: 'yellow-note', label: 'Butter' },
  { id: 'pink-note', label: 'Blossom' },
  { id: 'lavender-note', label: 'Lilac' },
];

const CreatePostModal = ({ currentUser, onClose, onCreated }) => {
  const [tab, setTab] = useState('photo'); // photo | audio | postit
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [frameStyle, setFrameStyle] = useState('polaroid');
  const [caption, setCaption] = useState('');
  const [mood, setMood] = useState(MOOD_TAGS[0]);

  // Audio recording state
  const { isRecording, duration, liveBars, startRecording, stopRecording, cancelRecording } =
    useAudioRecorder();
  const [recordedAudio, setRecordedAudio] = useState(null); // { blob, previewUrl, duration, waveform, ext }

  // Post-It state
  const [noteText, setNoteText] = useState('');
  const [noteTheme, setNoteTheme] = useState('pink-note');
  const postItRef = useRef(null);

  const [submitting, setSubmitting] = useState(false);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const handleStopAudio = async () => {
    const res = await stopRecording();
    if (res && res.blob) {
      setRecordedAudio({
        ...res,
        previewUrl: URL.createObjectURL(res.blob),
      });
    }
  };

  const handlePublish = async (destination = 'feed') => {
    if (submitting) return;
    setSubmitting(true);

    try {
      if (tab === 'photo') {
        if (!photoFile) return;
        const { blob } = await compressImage(photoFile, 1280, 0.8);
        const mediaUrl = await uploadMedia(blob, 'feed_photos', 'jpg');
        await push(ref(db, 'posts'), {
          author: currentUser,
          type: 'photo',
          mediaUrl,
          caption: caption.trim(),
          frameStyle,
          mood,
          timestamp: Date.now(),
          likes: { Sharan: false, Bhavika: false },
        });
      } else if (tab === 'audio') {
        if (!recordedAudio) return;
        const mediaUrl = await uploadMedia(recordedAudio.blob, 'feed_audio', recordedAudio.ext);
        await push(ref(db, 'posts'), {
          author: currentUser,
          type: 'audio_card',
          mediaUrl,
          duration: recordedAudio.duration,
          waveform: recordedAudio.waveform,
          caption: caption.trim(),
          mood,
          timestamp: Date.now(),
          likes: { Sharan: false, Bhavika: false },
        });
      } else if (tab === 'postit') {
        if (!noteText.trim()) return;
        if (destination === 'dms') {
          await push(ref(db, 'thoughts'), {
            type: 'postit',
            text: noteText.trim(),
            author: currentUser,
            timestamp: Date.now(),
            isSeen: false,
            isEdited: false,
          });
        } else {
          await push(ref(db, 'posts'), {
            author: currentUser,
            type: 'postit',
            mediaUrl: '',
            caption: noteText.trim(),
            frameStyle: noteTheme,
            mood: '📌 Post-It Note',
            timestamp: Date.now(),
            likes: { Sharan: false, Bhavika: false },
          });
        }
      }

      onCreated?.();
      onClose();
    } catch (err) {
      console.error('Error creating post:', err);
      alert('Failed to publish. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadPostIt = async () => {
    if (!postItRef.current) return;
    try {
      const canvas = await html2canvas(postItRef.current, { scale: 2, backgroundColor: null });
      const link = document.createElement('a');
      link.download = `note-${Date.now()}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch (err) {
      console.error('Could not export note image:', err);
    }
  };

  return (
    <div className="glass-modal-backdrop" onClick={onClose}>
      <div className="glass-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header-row">
          <h3>Create Memory ✨</h3>
          <button type="button" className="icon-circle-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="create-tabs">
          <button
            type="button"
            className={`create-tab-pill ${tab === 'photo' ? 'active' : ''}`}
            onClick={() => setTab('photo')}
          >
            <ImageIcon size={15} /> Photo
          </button>
          <button
            type="button"
            className={`create-tab-pill ${tab === 'audio' ? 'active' : ''}`}
            onClick={() => setTab('audio')}
          >
            <Mic size={15} /> Voice
          </button>
          <button
            type="button"
            className={`create-tab-pill ${tab === 'postit' ? 'active' : ''}`}
            onClick={() => setTab('postit')}
          >
            <StickyNote size={15} /> Post-It
          </button>
        </div>

        {tab === 'photo' && (
          <div>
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
              <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleFileChange} />
              {photoPreview ? (
                <img src={photoPreview} alt="Selected" className="photo-preview-img" style={{ marginBottom: 0 }} />
              ) : (
                <span style={{ color: 'var(--pink-accent)', fontWeight: 600 }}>
                  🌸 Tap to pick a photo
                </span>
              )}
            </label>

            <div className="frame-selector-row">
              {['polaroid', 'blossom', 'minimal'].map((f) => (
                <button
                  key={f}
                  type="button"
                  className={`frame-chip ${frameStyle === f ? 'active' : ''}`}
                  onClick={() => setFrameStyle(f)}
                >
                  {f.charAt(0).toUpperCase() + f.slice(1)}
                </button>
              ))}
            </div>

            <input
              type="text"
              className="modal-text-input"
              placeholder="Write a caption..."
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
            />

            <select
              className="modal-text-input"
              value={mood}
              onChange={(e) => setMood(e.target.value)}
            >
              {MOOD_TAGS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="btn-pink"
              style={{ width: '100%' }}
              disabled={!photoFile || submitting}
              onClick={() => handlePublish('feed')}
            >
              {submitting ? 'Posting...' : 'Share to Our Feed 🌸'}
            </button>
          </div>
        )}

        {tab === 'audio' && (
          <div>
            <div className="audio-memory-card" style={{ marginBottom: 12 }}>
              {isRecording ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                  <span className="rec-timer">Recording • {duration}s</span>
                  <div className="rec-live-bars" style={{ width: '100%', justifyContent: 'center' }}>
                    {liveBars.map((b, i) => (
                      <span
                        key={i}
                        className="rec-live-bar"
                        style={{ height: `${Math.round(Math.max(0.2, b) * 24)}px` }}
                      />
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button type="button" className="btn-glass" onClick={cancelRecording}>
                      Cancel
                    </button>
                    <button type="button" className="btn-pink" onClick={handleStopAudio}>
                      <Square size={14} fill="currentColor" /> Stop
                    </button>
                  </div>
                </div>
              ) : recordedAudio ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <AudioBubble
                    src={recordedAudio.previewUrl}
                    duration={recordedAudio.duration}
                    waveform={recordedAudio.waveform}
                  />
                  <button
                    type="button"
                    className="btn-glass"
                    onClick={() => {
                      URL.revokeObjectURL(recordedAudio.previewUrl);
                      setRecordedAudio(null);
                    }}
                  >
                    Re-record
                  </button>
                </div>
              ) : (
                <button type="button" className="btn-pink" onClick={startRecording}>
                  <Mic size={16} /> Record Voice Memory
                </button>
              )}
            </div>

            <input
              type="text"
              className="modal-text-input"
              placeholder="Title or caption for this voice card..."
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
            />

            <select
              className="modal-text-input"
              value={mood}
              onChange={(e) => setMood(e.target.value)}
            >
              {MOOD_TAGS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="btn-pink"
              style={{ width: '100%' }}
              disabled={!recordedAudio || submitting}
              onClick={() => handlePublish('feed')}
            >
              {submitting ? 'Posting...' : 'Post Voice Memory 🎙️'}
            </button>
          </div>
        )}

        {tab === 'postit' && (
          <div>
            <div className="frame-selector-row">
              {NOTE_THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`frame-chip ${noteTheme === t.id ? 'active' : ''}`}
                  onClick={() => setNoteTheme(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div ref={postItRef} className={`postit-editor-box ${noteTheme}`}>
              <textarea
                className="postit-textarea"
                placeholder="Write a handwritten note..."
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-glass"
                onClick={handleDownloadPostIt}
                disabled={!noteText.trim()}
                title="Download PNG"
              >
                <Download size={15} /> Save
              </button>
              <button
                type="button"
                className="btn-glass"
                style={{ flex: 1 }}
                disabled={!noteText.trim() || submitting}
                onClick={() => handlePublish('dms')}
              >
                Send to DMs
              </button>
              <button
                type="button"
                className="btn-pink"
                style={{ flex: 1 }}
                disabled={!noteText.trim() || submitting}
                onClick={() => handlePublish('feed')}
              >
                Post to Feed
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CreatePostModal;
