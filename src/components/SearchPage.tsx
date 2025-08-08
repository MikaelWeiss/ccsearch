import { useState, useEffect, useCallback } from "react";
import { invoke } from "@tauri-apps/api/core";
import { SearchResult, ConversationSummary } from "../types";
import "./SearchPage.css";

interface SearchPageProps {
  onOpenConversation: (path: string) => void;
}

function SearchPage({ onOpenConversation }: SearchPageProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<ConversationSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [totalResults, setTotalResults] = useState(0);

  const performSearch = useCallback(async (query: string) => {
    setLoading(true);
    try {
      const result: SearchResult = await invoke("search_conversations", { query });
      setSearchResults(result.conversations);
      setTotalResults(result.total);
    } catch (error) {
      console.error("Search failed:", error);
      setSearchResults([]);
      setTotalResults(0);
    } finally {
      setLoading(false);
    }
  }, []);

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      performSearch(searchQuery);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery, performSearch]);

  const formatDate = (timestamp: number) => {
    return new Date(timestamp * 1000).toLocaleDateString("en-US", {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const highlightMatch = (text: string, query: string) => {
    if (!query.trim()) return text;
    
    const regex = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    const parts = text.split(regex);
    
    return parts.map((part, index) => (
      regex.test(part) ? (
        <mark key={index} className="highlight">{part}</mark>
      ) : (
        part
      )
    ));
  };

  return (
    <div className="search-page">
      <div className="search-header">
        <div className="logo">
          <div className="logo-icon">🔍</div>
          <div className="logo-text">Claude Code Search</div>
        </div>
        
        <div className="search-container">
          <input
            type="text"
            className="search-input"
            placeholder="Search through your Claude Code conversations..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            autoFocus
          />
          {loading && <div className="search-spinner">⏳</div>}
        </div>
        
        {totalResults > 0 && (
          <div className="search-stats">
            Found {totalResults} conversation{totalResults !== 1 ? 's' : ''}
          </div>
        )}
      </div>

      <div className="search-results">
        {searchResults.map((conversation) => (
          <div
            key={conversation.id}
            className="conversation-item"
            onClick={() => onOpenConversation(conversation.path)}
          >
            <div className="conversation-header">
              <h3 className="conversation-title">
                {highlightMatch(conversation.title, searchQuery)}
              </h3>
              <div className="conversation-meta">
                <span className="message-count">
                  {conversation.message_count} messages
                </span>
                <span className="conversation-date">
                  {formatDate(conversation.last_modified)}
                </span>
              </div>
            </div>
            
            {conversation.preview && (
              <div className="conversation-preview">
                {highlightMatch(conversation.preview, searchQuery)}
              </div>
            )}
            
            <div className="conversation-path">
              {conversation.path.replace(/.*\/([^/]+)\/[^/]+$/, '$1')}
            </div>
          </div>
        ))}
        
        {!loading && searchResults.length === 0 && searchQuery && (
          <div className="no-results">
            <div className="no-results-icon">🔍</div>
            <h3>No conversations found</h3>
            <p>Try adjusting your search terms or search for something else.</p>
          </div>
        )}
        
        {!loading && searchResults.length === 0 && !searchQuery && (
          <div className="empty-state">
            <div className="empty-state-icon">💬</div>
            <h3>Search your Claude Code conversations</h3>
            <p>Start typing to find conversations, messages, and code snippets from your Claude Code history.</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default SearchPage;