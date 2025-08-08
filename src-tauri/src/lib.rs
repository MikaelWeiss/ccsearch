use serde::{Deserialize, Serialize};
use std::fs;
use std::path::Path;
use walkdir::WalkDir;

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct ConversationMessage {
    pub role: String,
    pub content: String,
    pub timestamp: Option<String>,
    pub uuid: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct ConversationSummary {
    pub id: String,
    pub title: String,
    pub path: String,
    pub last_modified: u64,
    pub message_count: usize,
    pub preview: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SearchResult {
    pub conversations: Vec<ConversationSummary>,
    pub total: usize,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct FullConversation {
    pub id: String,
    pub title: String,
    pub messages: Vec<ConversationMessage>,
    pub path: String,
}

#[tauri::command]
async fn get_conversations() -> Result<Vec<ConversationSummary>, String> {
    let home_dir = std::env::var("HOME").map_err(|_| "Could not get home directory")?;
    let projects_path = format!("{}/.claude/projects", home_dir);
    
    if !Path::new(&projects_path).exists() {
        return Err("Claude projects directory not found".to_string());
    }

    let mut conversations = Vec::new();
    
    for entry in WalkDir::new(&projects_path).into_iter().filter_map(|e| e.ok()) {
        if entry.file_type().is_file() && entry.path().extension().map_or(false, |ext| ext == "jsonl") {
            if let Ok(summary) = parse_conversation_summary(entry.path()) {
                conversations.push(summary);
            }
        }
    }
    
    conversations.sort_by(|a, b| b.last_modified.cmp(&a.last_modified));
    Ok(conversations)
}

#[tauri::command]
async fn search_conversations(query: String) -> Result<SearchResult, String> {
    if query.trim().is_empty() {
        let all_conversations = get_conversations().await?;
        return Ok(SearchResult {
            conversations: all_conversations.clone(),
            total: all_conversations.len(),
        });
    }

    let home_dir = std::env::var("HOME").map_err(|_| "Could not get home directory")?;
    let projects_path = format!("{}/.claude/projects", home_dir);
    
    let query_lower = query.to_lowercase();
    let mut results = Vec::new();
    
    for entry in WalkDir::new(&projects_path).into_iter().filter_map(|e| e.ok()) {
        if entry.file_type().is_file() && entry.path().extension().map_or(false, |ext| ext == "jsonl") {
            if let Ok(content) = fs::read_to_string(entry.path()) {
                if content.to_lowercase().contains(&query_lower) {
                    if let Ok(summary) = parse_conversation_summary(entry.path()) {
                        results.push(summary);
                    }
                }
            }
        }
    }
    
    results.sort_by(|a, b| b.last_modified.cmp(&a.last_modified));
    
    Ok(SearchResult {
        total: results.len(),
        conversations: results,
    })
}

#[tauri::command]
async fn get_conversation(path: String) -> Result<FullConversation, String> {
    if !Path::new(&path).exists() {
        return Err("Conversation file not found".to_string());
    }
    
    let content = fs::read_to_string(&path).map_err(|e| e.to_string())?;
    parse_full_conversation(&path, &content)
}

fn parse_conversation_summary(path: &Path) -> Result<ConversationSummary, String> {
    let content = fs::read_to_string(path).map_err(|e| e.to_string())?;
    let metadata = fs::metadata(path).map_err(|e| e.to_string())?;
    
    let mut title = "Untitled Conversation".to_string();
    let mut message_count = 0;
    let mut preview = String::new();
    let mut first_user_message = true;
    
    for line in content.lines() {
        if line.trim().is_empty() {
            continue;
        }
        
        if let Ok(json) = serde_json::from_str::<serde_json::Value>(line) {
            if json["type"] == "summary" {
                if let Some(summary_text) = json["summary"].as_str() {
                    title = summary_text.to_string();
                }
            } else if json["type"] == "user" || json["type"] == "assistant" {
                message_count += 1;
                
                if json["type"] == "user" && first_user_message {
                    if let Some(message_content) = json["message"]["content"].as_str() {
                        preview = if message_content.len() > 100 {
                            format!("{}...", &message_content[..100])
                        } else {
                            message_content.to_string()
                        };
                        first_user_message = false;
                    }
                }
            }
        }
    }
    
    if preview.is_empty() && message_count > 0 {
        preview = "No preview available".to_string();
    }
    
    let id = path.file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("unknown")
        .to_string();
    
    Ok(ConversationSummary {
        id,
        title,
        path: path.to_string_lossy().to_string(),
        last_modified: metadata.modified().unwrap().duration_since(std::time::UNIX_EPOCH).unwrap().as_secs(),
        message_count,
        preview,
    })
}

fn parse_full_conversation(path: &str, content: &str) -> Result<FullConversation, String> {
    let mut title = "Untitled Conversation".to_string();
    let mut messages = Vec::new();
    
    for line in content.lines() {
        if line.trim().is_empty() {
            continue;
        }
        
        if let Ok(json) = serde_json::from_str::<serde_json::Value>(line) {
            if json["type"] == "summary" {
                if let Some(summary_text) = json["summary"].as_str() {
                    title = summary_text.to_string();
                }
            } else if json["type"] == "user" {
                if let Some(message_content) = json["message"]["content"].as_str() {
                    messages.push(ConversationMessage {
                        role: "user".to_string(),
                        content: message_content.to_string(),
                        timestamp: json["timestamp"].as_str().map(|s| s.to_string()),
                        uuid: json["uuid"].as_str().map(|s| s.to_string()),
                    });
                }
            } else if json["type"] == "assistant" {
                if let Some(message_obj) = json["message"].as_object() {
                    let content = if let Some(content_array) = message_obj["content"].as_array() {
                        content_array.iter()
                            .filter_map(|c| c["text"].as_str())
                            .collect::<Vec<_>>()
                            .join("")
                    } else if let Some(content_str) = message_obj["content"].as_str() {
                        content_str.to_string()
                    } else {
                        "No content".to_string()
                    };
                    
                    messages.push(ConversationMessage {
                        role: "assistant".to_string(),
                        content,
                        timestamp: json["timestamp"].as_str().map(|s| s.to_string()),
                        uuid: json["uuid"].as_str().map(|s| s.to_string()),
                    });
                }
            }
        }
    }
    
    let id = Path::new(path)
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("unknown")
        .to_string();
    
    Ok(FullConversation {
        id,
        title,
        messages,
        path: path.to_string(),
    })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            get_conversations,
            search_conversations,
            get_conversation
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}