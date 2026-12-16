import React from 'react';
import { Home, MessageCircle, PlusCircle, Heart } from 'lucide-react';

const NavBar = ({ activeTab, onSelectTab, onOpenCreate, currentUser, hasUnreadDMs }) => {
  const tabs = [
    { id: 'feed', label: 'Feed', icon: Home },
    { id: 'dms', label: 'DMs', icon: MessageCircle, badge: hasUnreadDMs },
    { id: 'create', label: 'Create', icon: PlusCircle, isCreate: true },
    { id: 'us', label: 'Us', icon: Heart },
  ];

  return (
    <nav className="nav-bar" aria-label="Primary navigation">
      <div className="nav-brand">
        <span className="nav-brand-badge">🌸</span>
        <span>Sharan &amp; Bhavika</span>
      </div>

      <div className="nav-tabs">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              className={`nav-tab-btn ${isActive ? 'active' : ''} ${tab.isCreate ? 'create-tab' : ''}`}
              onClick={() => (tab.isCreate ? onOpenCreate() : onSelectTab(tab.id))}
            >
              <Icon size={20} strokeWidth={isActive || tab.isCreate ? 2.3 : 1.9} />
              <span>{tab.label}</span>
              {tab.badge && <span className="nav-unread-dot" aria-label="Unread messages" />}
            </button>
          );
        })}
      </div>

      <div className="nav-user-pill" title={`Signed in as ${currentUser}`}>
        <span className="nav-user-dot" />
        <span>{currentUser}</span>
      </div>
    </nav>
  );
};

export default NavBar;
