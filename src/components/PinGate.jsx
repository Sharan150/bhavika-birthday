import React, { useState, useEffect } from 'react';
import { ref, get, update } from 'firebase/database';
import { Lock, Sparkles } from 'lucide-react';
import { db } from '../firebase';
import './PinGate.css';

export async function hashPin(pin) {
  const input = `sb-blossom:${pin}`;
  if (window.crypto?.subtle) {
    const data = new TextEncoder().encode(input);
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv-${(h >>> 0).toString(16)}`;
}

const STORAGE_KEY_PIN = 'sb_verified_pin_hash';
const STORAGE_KEY_USER = 'sb_last_user';
const SESSION_KEY_USER = 'sb_session_user';

export function getSavedSessionUser() {
  return (
    sessionStorage.getItem(SESSION_KEY_USER) ||
    localStorage.getItem(STORAGE_KEY_USER) ||
    'Sharan'
  );
}

export function setSavedSessionUser(user) {
  sessionStorage.setItem(SESSION_KEY_USER, user);
  localStorage.setItem(STORAGE_KEY_USER, user);
}

export function clearSavedAuth() {
  localStorage.removeItem(STORAGE_KEY_PIN);
  sessionStorage.removeItem(SESSION_KEY_USER);
}

const PinGate = ({ onUnlock }) => {
  const [selectedUser, setSelectedUser] = useState(
    () => sessionStorage.getItem(SESSION_KEY_USER) || localStorage.getItem(STORAGE_KEY_USER) || 'Sharan'
  );
  const [pin, setPin] = useState('');
  const [remoteHash, setRemoteHash] = useState(undefined); // undefined = loading, null = not set yet
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    const configRef = ref(db, 'config');
    get(configRef)
      .then((snap) => {
        if (!active) return;
        const val = snap.val() || {};
        const storedHash = val.passcodeHash || null;
        setRemoteHash(storedHash);

        const localHash = localStorage.getItem(STORAGE_KEY_PIN);
        if (storedHash && localHash && localHash === storedHash) {
          const user =
            sessionStorage.getItem(SESSION_KEY_USER) ||
            localStorage.getItem(STORAGE_KEY_USER) ||
            'Sharan';
          setSavedSessionUser(user);
          onUnlock(user);
        }
      })
      .catch(() => {
        if (!active) return;
        setRemoteHash(null);
      });

    return () => {
      active = false;
    };
  }, [onUnlock]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (pin.length !== 4 || !/^\d{4}$/.test(pin)) {
      setError('Enter a 4-digit passcode 🌸');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const enteredHash = await hashPin(pin);

      if (!remoteHash) {
        await update(ref(db, 'config'), {
          passcodeHash: enteredHash,
          anniversaryDate: '2024-06-14',
        });
        localStorage.setItem(STORAGE_KEY_PIN, enteredHash);
        setSavedSessionUser(selectedUser);
        onUnlock(selectedUser);
        return;
      }

      if (enteredHash === remoteHash) {
        localStorage.setItem(STORAGE_KEY_PIN, enteredHash);
        setSavedSessionUser(selectedUser);
        onUnlock(selectedUser);
      } else {
        setError('Wrong passcode, try again 💭');
        setPin('');
      }
    } catch (err) {
      console.error('PIN verification error:', err);
      setError('Could not connect to Firebase. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (remoteHash === undefined) {
    return (
      <div className="pin-gate-container">
        <div className="pin-gate-badge">
          <Sparkles size={14} /> Private Space
        </div>
        <h1 className="pin-gate-title">Sharan & Bhavika</h1>
        <p className="pin-gate-subtitle">Unlocking our cherry blossom space...</p>
      </div>
    );
  }

  return (
    <form className="pin-gate-container" onSubmit={handleSubmit}>
      <div className="pin-gate-badge">
        <Lock size={13} /> Just the Two of Us
      </div>
      <h1 className="pin-gate-title">Who&apos;s here?</h1>
      <p className="pin-gate-subtitle">
        {remoteHash
          ? 'Pick your profile and enter our 4-digit passcode'
          : 'First time here! Pick your profile & set our 4-digit passcode'}
      </p>

      <div className="who-selector">
        {['Sharan', 'Bhavika'].map((name) => (
          <button
            key={name}
            type="button"
            className={`who-card ${selectedUser === name ? 'selected' : ''}`}
            onClick={() => setSelectedUser(name)}
          >
            <div className="who-avatar">{name.charAt(0)}</div>
            <span className="who-name">{name}</span>
          </button>
        ))}
      </div>

      <div className="pin-dots-row" aria-hidden="true">
        {[0, 1, 2, 3].map((idx) => (
          <span key={idx} className={`pin-dot ${pin.length > idx ? 'filled' : ''}`} />
        ))}
      </div>

      <input
        type="password"
        inputMode="numeric"
        pattern="\d*"
        maxLength={4}
        className="pin-hidden-input"
        placeholder="••••"
        value={pin}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
          setPin(digits);
          setError('');
        }}
        autoFocus
      />

      {error && <div className="pin-error">{error}</div>}

      <button type="submit" className="btn-pink" style={{ width: '100%' }} disabled={submitting}>
        {submitting ? 'Checking...' : remoteHash ? 'Enter Our Space 🌸' : 'Set Passcode & Enter 🌸'}
      </button>

      <p className="pin-hint">
        {remoteHash
          ? 'Stays unlocked on your device until you lock or switch user.'
          : 'This passcode protects your private feed, stories, DMs & calls.'}
      </p>
    </form>
  );
};

export default PinGate;
