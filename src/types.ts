export interface ConversationMessage {
  role: string;
  content: string;
  timestamp?: string;
  uuid?: string;
}

export interface ConversationSummary {
  id: string;
  title: string;
  path: string;
  last_modified: number;
  message_count: number;
  preview: string;
}

export interface SearchResult {
  conversations: ConversationSummary[];
  total: number;
}

export interface FullConversation {
  id: string;
  title: string;
  messages: ConversationMessage[];
  path: string;
}