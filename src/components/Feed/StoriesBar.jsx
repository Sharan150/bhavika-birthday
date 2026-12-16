import React from 'react';
import { Plus } from 'lucide-react';

const StoriesBar = ({ currentUser, partner, stories, onOpenStory, onOpenAddStory }) => {
  const getAuthorStories = (author) =>
    stories.filter((s) => s.author === author).sort((a, b) => a.timestamp - b.timestamp);

  const renderUserStory = (person) => {
    const list = getAuthorStories(person);
    const hasStories = list.length > 0;
    const hasUnseen =
      person === partner && list.some((s) => !s.seenByPartner);

    const latestThumb = hasStories ? list[list.length - 1].mediaUrl : null;

    return (
      <button
        key={person}
        type="button"
        className="story-item-btn"
        onClick={() => (hasStories ? onOpenStory(person) : onOpenAddStory())}
      >
        <div
          className={`story-ring ${
            hasUnseen ? 'unseen' : hasStories ? 'seen-active' : ''
          }`}
        >
          <div className="story-avatar-inner">
            {latestThumb ? (
              <img src={latestThumb} alt={`${person}'s story`} />
            ) : (
              person.charAt(0)
            )}
          </div>
        </div>
        <span className="story-label">
          {person === currentUser ? 'Your Story' : person}
        </span>
      </button>
    );
  };

  return (
    <div className="stories-bar">
      <button type="button" className="story-item-btn" onClick={onOpenAddStory}>
        <div className="story-ring add-ring">
          <div className="story-avatar-inner add-inner">
            <Plus size={24} />
          </div>
        </div>
        <span className="story-label">Add Story</span>
      </button>

      {renderUserStory(currentUser)}
      {renderUserStory(partner)}
    </div>
  );
};

export default StoriesBar;
