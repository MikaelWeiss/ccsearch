import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import SearchPage from "./components/SearchPage";
import ConversationPage from "./components/ConversationPage";
import { FullConversation } from "./types";
import "./App.css";

type AppView = 'search' | 'conversation';

function App() {
  const [currentView, setCurrentView] = useState<AppView>('search');
  const [currentConversation, setCurrentConversation] = useState<FullConversation | null>(null);

  const handleOpenConversation = async (path: string) => {
    try {
      const conversation: FullConversation = await invoke("get_conversation", { path });
      setCurrentConversation(conversation);
      setCurrentView('conversation');
    } catch (error) {
      console.error("Failed to load conversation:", error);
    }
  };

  const handleBackToSearch = () => {
    setCurrentView('search');
    setCurrentConversation(null);
  };

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey && e.key === '[') {
        e.preventDefault();
        handleBackToSearch();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="app">
      {currentView === 'search' && (
        <SearchPage onOpenConversation={handleOpenConversation} />
      )}
      {currentView === 'conversation' && currentConversation && (
        <ConversationPage 
          conversation={currentConversation}
          onBack={handleBackToSearch}
        />
      )}
    </div>
  );
}

export default App;
