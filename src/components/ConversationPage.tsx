import { FullConversation } from "../types";
import "./ConversationPage.css";

interface ConversationPageProps {
  conversation: FullConversation;
  onBack: () => void;
}

function ConversationPage({ conversation, onBack }: ConversationPageProps) {
  const formatTimestamp = (timestamp?: string) => {
    if (!timestamp) return '';
    
    try {
      const date = new Date(timestamp);
      return date.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      });
    } catch {
      return '';
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  const formatContent = (content: string) => {
    // Simple formatting for code blocks and line breaks
    return content.split('\n').map((line, index) => (
      <span key={index}>
        {line}
        {index < content.split('\n').length - 1 && <br />}
      </span>
    ));
  };

  return (
    <div className="conversation-page">
      <nav className="nav-bar">
        <div className="nav-left">
          <button className="back-button" onClick={onBack}>
            ←
          </button>
          <div className="logo">
            <div className="logo-icon">∞</div>
            <div className="logo-text">Claude Code</div>
          </div>
          <div className="nav-pills">
            <div className="nav-pill active">Chat</div>
          </div>
        </div>
        <div className="nav-right">
          <div className="conversation-title-nav">{conversation.title}</div>
        </div>
      </nav>

      <div className="main-container">
        <div className="chat-container">
          <div className="chat-area">
            {conversation.messages.map((message, index) => (
              <div key={message.uuid || index} className={`message ${message.role}`}>
                <div className="avatar">
                  {message.role === 'assistant' ? '∞' : 'U'}
                </div>
                <div className="message-wrapper">
                  <div className="message-content">
                    {formatContent(message.content)}
                  </div>
                  <div className="message-meta">
                    <span className="meta-btn" onClick={() => copyToClipboard(message.content)}>
                      Copy
                    </span>
                    {message.timestamp && (
                      <span className="meta-time">
                        {formatTimestamp(message.timestamp)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default ConversationPage;