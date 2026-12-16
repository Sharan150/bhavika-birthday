import React, { useState } from 'react';
import { ref, update } from 'firebase/database';
import { Heart, Grid, Settings, Lock, RefreshCw, Calendar, X } from 'lucide-react';
import { db } from '../../firebase';
import { hashPin } from '../PinGate';
import './Profile.css';

const UsProfileView = ({
  currentUser,
  partner,
  posts,
  thoughts,
  anniversaryDate,
  petalsEnabled,
  onTogglePetals,
  onSwitchUser,
  onLockApp,
  onShowToast,
}) => {
  const [lightboxUrl, setLightboxUrl] = useState('');
  const [newPin, setNewPin] = useState('');
  const [editingDate, setEditingDate] = useState(false);
  const [dateInput, setDateInput] = useState(anniversaryDate || '2024-06-14');

  const photoPosts = posts.filter((p) => p.type === 'photo' && p.mediaUrl);
  const chatPhotos = thoughts.filter((t) => t.type === 'image' && !t.viewOnce && t.mediaUrl);
  const allGridPhotos = [
    ...photoPosts.map((p) => ({ id: p.id, url: p.mediaUrl })),
    ...chatPhotos.map((t) => ({ id: t.id, url: t.mediaUrl })),
  ];

  const voiceCount =
    posts.filter((p) => p.type === 'audio_card').length +
    thoughts.filter((t) => t.type === 'audio').length;

  const postItCount =
    posts.filter((p) => p.type === 'postit').length +
    thoughts.filter((t) => t.type === 'postit').length;

  const daysTogether = (() => {
    const start = new Date(anniversaryDate || '2024-06-14');
    if (Number.isNaN(start.getTime())) return 1;
    const diff = Date.now() - start.getTime();
    return Math.max(1, Math.floor(diff / (1000 * 60 * 60 * 24)));
  })();

  const handleSaveDate = async (e) => {
    e.preventDefault();
    if (!dateInput) return;
    await update(ref(db, 'config'), { anniversaryDate: dateInput });
    setEditingDate(false);
    onShowToast?.('Special date updated 💖');
  };

  const handleChangePin = async (e) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(newPin)) {
      alert('Enter a 4-digit PIN');
      return;
    }
    const hashed = await hashPin(newPin);
    await update(ref(db, 'config'), { passcodeHash: hashed });
    localStorage.setItem('sb_verified_pin_hash', hashed);
    setNewPin('');
    onShowToast?.('Shared PIN updated 🔒');
  };

  return (
    <div className="us-profile-view soft-scroll">
      <div className="us-hero-card">
        <div className="overlapping-avatars">
          <div className="us-avatar-circle">S</div>
          <div className="us-avatar-circle second">B</div>
        </div>
        <h2 className="us-title">Sharan &amp; Bhavika</h2>
        <p className="us-bio">Our private cherry blossom corner — just us two 🌸</p>

        <button
          type="button"
          className="days-together-pill"
          style={{ border: 'none' }}
          onClick={() => {
            setDateInput(anniversaryDate || '2024-06-14');
            setEditingDate((v) => !v);
          }}
          title="Tap to change special date"
        >
          <Heart size={15} fill="currentColor" />
          <span>{daysTogether} days together</span>
          <Calendar size={14} />
        </button>

        {editingDate && (
          <form
            onSubmit={handleSaveDate}
            style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 12 }}
          >
            <input
              type="date"
              value={dateInput}
              onChange={(e) => setDateInput(e.target.value)}
              className="modal-text-input"
              style={{ width: 'auto', marginBottom: 0, padding: '6px 10px' }}
            />
            <button type="submit" className="btn-pink" style={{ padding: '6px 14px' }}>
              Save
            </button>
          </form>
        )}
      </div>

      <div className="us-stats-grid">
        <div className="us-stat-card">
          <div className="us-stat-num">{allGridPhotos.length}</div>
          <div className="us-stat-label">Photos</div>
        </div>
        <div className="us-stat-card">
          <div className="us-stat-num">{voiceCount}</div>
          <div className="us-stat-label">Voice Notes</div>
        </div>
        <div className="us-stat-card">
          <div className="us-stat-num">{postItCount}</div>
          <div className="us-stat-label">Post-Its</div>
        </div>
      </div>

      <div className="us-section-card">
        <h3 className="us-section-heading">
          <Grid size={16} /> Shared Photo Grid
        </h3>
        {allGridPhotos.length === 0 ? (
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.86rem' }}>
            Photos shared in Feed or DMs will appear here 🌸
          </p>
        ) : (
          <div className="photo-grid-3">
            {allGridPhotos.map((item) => (
              <button
                key={item.id}
                type="button"
                className="photo-grid-tile"
                onClick={() => setLightboxUrl(item.url)}
              >
                <img src={item.url} alt="Shared memory" />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="us-section-card">
        <h3 className="us-section-heading">
          <Settings size={16} /> Space Settings
        </h3>

        <div className="settings-row">
          <span className="settings-label">Falling Cherry Blossom Petals</span>
          <button
            type="button"
            className={`toggle-switch ${petalsEnabled ? 'on' : ''}`}
            onClick={onTogglePetals}
            aria-label="Toggle petals animation"
          >
            <span className="toggle-knob" />
          </button>
        </div>

        <div className="settings-row">
          <span className="settings-label">
            Signed in as <strong>{currentUser}</strong>
          </span>
          <button type="button" className="btn-glass" onClick={onSwitchUser}>
            <RefreshCw size={14} /> Switch to {partner}
          </button>
        </div>

        <form className="settings-row" onSubmit={handleChangePin}>
          <input
            type="password"
            inputMode="numeric"
            maxLength={4}
            placeholder="New 4-digit PIN"
            value={newPin}
            onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
            className="modal-text-input"
            style={{ width: 160, marginBottom: 0, padding: '8px 12px' }}
          />
          <button type="submit" className="btn-glass">
            Update PIN
          </button>
        </form>

        <div className="settings-row">
          <span className="settings-label">Lock Private Space</span>
          <button type="button" className="btn-pink" onClick={onLockApp} style={{ padding: '8px 14px' }}>
            <Lock size={14} /> Lock Now
          </button>
        </div>
      </div>

      {lightboxUrl && (
        <div className="glass-modal-backdrop" onClick={() => setLightboxUrl('')}>
          <div className="lightbox-card" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="lightbox-close" onClick={() => setLightboxUrl('')}>
              <X size={20} />
            </button>
            <img src={lightboxUrl} alt="Memory" className="lightbox-img" />
          </div>
        </div>
      )}
    </div>
  );
};

export default UsProfileView;
