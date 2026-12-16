import React, { useState, useRef } from 'react';
import { Image as ImageIcon, Mic, Send, Smile, Trash2, X, Eye, EyeOff } from 'lucide-react';
import { useAudioRecorder } from '../../hooks/useAudioRecorder';
import { compressImage, uploadMedia } from '../../utils/media';

const EMOJIS = [
  '🌸', '💖', '✨', '🎂', '🍰',
  '🥰', '🥺', '😂', '😍', '😭',
  '👍', '🎉', '🎈', '🎁', '❤️', '💕',
];

function formatTimer(secs) {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

const ChatInput = React.memo(({ onSendMessage, onSendPhoto, onSendVoice, onTyping, replyTo, onCancelReply }) => {
  const [text, setText] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [pendingPhoto, setPendingPhoto] = useState(null); // { file, previewUrl }
  const [photoCaption, setPhotoCaption] = useState('');
  const [viewOnce, setViewOnce] = useState(false);
  const [uploading, setUploading] = useState(false);

  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);

  const {
    isRecording,
    duration,
    liveBars,
    error: micError,
    startRecording,
    stopRecording,
    cancelRecording,
  } = useAudioRecorder();

  const handleSend = () => {
    if (!text.trim()) return;
    onSendMessage(text.trim());
    setText('');
    setShowEmojiPicker(false);
    onTyping(false);
    setTimeout(() => textareaRef.current?.focus(), 0);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleTextChange = (e) => {
    const val = e.target.value;
    setText(val);
    onTyping(val.trim().length > 0);
  };

  const handleEmojiClick = (emoji) => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const newText = text.substring(0, start) + emoji + text.substring(end);
    setText(newText);
    onTyping(true);
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + emoji.length, start + emoji.length);
    }, 0);
  };

  const handlePickPhoto = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const previewUrl = URL.createObjectURL(file);
    setPendingPhoto({ file, previewUrl });
    setPhotoCaption('');
    setViewOnce(false);
    e.target.value = '';
  };

  const closePhotoModal = () => {
    if (pendingPhoto?.previewUrl) URL.revokeObjectURL(pendingPhoto.previewUrl);
    setPendingPhoto(null);
    setPhotoCaption('');
    setViewOnce(false);
  };

  const handleSendPhotoConfirm = async () => {
    if (!pendingPhoto || uploading) return;
    setUploading(true);
    try {
      const { blob } = await compressImage(pendingPhoto.file, 1280, 0.8);
      const url = await uploadMedia(blob, 'chat_photos', 'jpg');
      await onSendPhoto({
        mediaUrl: url,
        caption: photoCaption.trim(),
        viewOnce,
      });
      closePhotoModal();
    } catch (err) {
      console.error('Photo upload error:', err);
      alert('Failed to send photo. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const handleSendVoiceNote = async () => {
    if (uploading) return;
    setUploading(true);
    try {
      const result = await stopRecording();
      if (result && result.blob && result.blob.size > 0) {
        const url = await uploadMedia(result.blob, 'voice_notes', result.ext);
        await onSendVoice({
          mediaUrl: url,
          duration: result.duration,
          waveform: result.waveform,
        });
      }
    } catch (err) {
      console.error('Voice note upload error:', err);
      alert('Failed to send voice note.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="chat-input-container">
      {replyTo && (
        <div className="replying-banner">
          <div className="replying-banner-text">
            <strong>Replying to {replyTo.author}</strong>
            <span>{replyTo.preview}</span>
          </div>
          <button type="button" className="replying-close-btn" onClick={onCancelReply}>
            <X size={15} />
          </button>
        </div>
      )}

      {micError && <div className="mic-error-banner">{micError}</div>}

      {isRecording ? (
        <div className="chat-input-bar recording-bar">
          <button
            type="button"
            className="icon-circle-btn"
            onClick={cancelRecording}
            title="Cancel recording"
            disabled={uploading}
          >
            <Trash2 size={16} />
          </button>

          <div className="recording-live-status">
            <span className="rec-pulse-dot" />
            <span className="rec-timer">{formatTimer(duration)}</span>
            <div className="rec-live-bars">
              {liveBars.map((val, idx) => (
                <span
                  key={idx}
                  className="rec-live-bar"
                  style={{ height: `${Math.round(Math.max(0.18, val) * 22)}px` }}
                />
              ))}
            </div>
          </div>

          <button
            type="button"
            className="chat-send-btn active"
            onClick={handleSendVoiceNote}
            disabled={uploading}
            title="Send voice note"
          >
            <Send size={18} />
          </button>
        </div>
      ) : (
        <div className="chat-input-bar">
          <button
            type="button"
            className="emoji-trigger-btn"
            onClick={() => setShowEmojiPicker((s) => !s)}
            title="Choose emoji"
          >
            <Smile size={21} />
          </button>

          {showEmojiPicker && (
            <div className="emoji-picker-drawer">
              {EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  className="emoji-btn"
                  onClick={() => handleEmojiClick(emoji)}
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={handlePickPhoto}
          />
          <button
            type="button"
            className="emoji-trigger-btn"
            onClick={() => fileInputRef.current?.click()}
            title="Send photo"
          >
            <ImageIcon size={20} />
          </button>

          <textarea
            ref={textareaRef}
            className="chat-textarea"
            placeholder="Message..."
            value={text}
            onChange={handleTextChange}
            onKeyDown={handleKeyDown}
            rows={1}
          />

          {text.trim() ? (
            <button
              type="button"
              className="chat-send-btn active"
              onClick={handleSend}
              title="Send message"
            >
              <Send size={19} />
            </button>
          ) : (
            <button
              type="button"
              className="chat-mic-btn"
              onClick={startRecording}
              title="Record voice note"
              disabled={uploading}
            >
              <Mic size={19} />
            </button>
          )}
        </div>
      )}

      {/* Photo Preview Modal */}
      {pendingPhoto && (
        <div className="glass-modal-backdrop" onClick={closePhotoModal}>
          <div className="glass-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header-row">
              <h3>Send Photo 🌸</h3>
              <button type="button" className="icon-circle-btn" onClick={closePhotoModal}>
                <X size={18} />
              </button>
            </div>
            <img src={pendingPhoto.previewUrl} alt="Preview" className="photo-preview-img" />
            <input
              type="text"
              className="modal-text-input"
              placeholder="Add a sweet caption..."
              value={photoCaption}
              onChange={(e) => setPhotoCaption(e.target.value)}
            />
            <button
              type="button"
              className={`view-once-toggle-btn ${viewOnce ? 'active' : ''}`}
              onClick={() => setViewOnce((v) => !v)}
            >
              {viewOnce ? <EyeOff size={16} /> : <Eye size={16} />}
              <span>{viewOnce ? 'View Once: ON (disappears after opening)' : 'View Once: OFF'}</span>
            </button>
            <div className="modal-actions-row">
              <button type="button" className="btn-glass" onClick={closePhotoModal}>
                Cancel
              </button>
              <button
                type="button"
                className="btn-pink"
                onClick={handleSendPhotoConfirm}
                disabled={uploading}
              >
                {uploading ? 'Sending...' : 'Send Photo'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

export default ChatInput;
