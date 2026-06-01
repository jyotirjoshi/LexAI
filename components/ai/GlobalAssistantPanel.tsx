'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useAppUI } from '@/components/providers/AppUIProvider';

interface Conversation {
  id: string;
  title: string | null;
  updatedAt: string;
}

interface Message {
  id?: string;
  role: 'user' | 'assistant';
  content: string;
}

export default function GlobalAssistantPanel() {
  const pathname = usePathname();
  const { assistantOpen, setAssistantOpen } = useAppUI();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const pageContext = useMemo(() => {
    const bits = pathname.split('/').filter(Boolean);
    return {
      path: pathname,
      section: bits[0] || 'dashboard',
      matterId: bits[0] === 'matters' && bits[1] ? bits[1] : null,
      documentId: bits[0] === 'documents' && bits[1] ? bits[1] : null,
    };
  }, [pathname]);

  useEffect(() => {
    async function loadConversations() {
      const res = await fetch('/api/assistant/conversations');
      if (!res.ok) return;
      const data = await res.json();
      setConversations(data.conversations || []);
      if (data.conversations?.[0]?.id) {
        setConversationId(data.conversations[0].id);
      }
    }
    loadConversations();
  }, []);

  useEffect(() => {
    async function loadMessages() {
      if (!conversationId) return;
      const res = await fetch(`/api/assistant/conversations?conversationId=${conversationId}`);
      if (!res.ok) return;
      const data = await res.json();
      setMessages(data.messages || []);
    }
    loadMessages();
  }, [conversationId]);

  async function createConversation() {
    const res = await fetch('/api/assistant/conversations', { method: 'POST' });
    if (!res.ok) return;
    const data = await res.json();
    setConversations((prev) => [data.conversation, ...prev]);
    setConversationId(data.conversation.id);
    setMessages([]);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const question = input.trim();
    if (!question || loading) return;

    const userMessage: Message = { role: 'user', content: question };
    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setLoading(true);

    let activeConversationId = conversationId;
    if (!activeConversationId) {
      const res = await fetch('/api/assistant/conversations', { method: 'POST' });
      if (!res.ok) {
        setLoading(false);
        return;
      }
      const data = await res.json();
      activeConversationId = data.conversation.id;
      setConversationId(activeConversationId);
      setConversations((prev) => [data.conversation, ...prev]);
    }

    setMessages((prev) => [...prev, { role: 'assistant', content: '' }]);

    try {
      const res = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversationId: activeConversationId,
          message: question,
          pageContext,
        }),
      });

      if (!res.body) {
        throw new Error('No response stream');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let finalText = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value);
        finalText += chunk;
        setMessages((prev) => {
          const next = [...prev];
          const last = next[next.length - 1];
          if (last && last.role === 'assistant') {
            last.content = finalText;
          }
          return next;
        });
      }
    } catch {
      setMessages((prev) => {
        const next = [...prev];
        const last = next[next.length - 1];
        if (last && last.role === 'assistant') {
          last.content = 'I hit an error while responding. Please try again.';
        }
        return next;
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button
        onClick={() => setAssistantOpen(!assistantOpen)}
        className="fixed bottom-6 right-6 z-40 rounded-full bg-navy-800 px-4 py-3 text-sm font-semibold text-white shadow-xl hover:bg-navy-700"
      >
        AI Assistant
      </button>

      {assistantOpen && (
        <aside className="fixed right-0 top-0 z-50 flex h-screen w-full max-w-md flex-col border-l border-gray-200 bg-white shadow-2xl">
          <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-navy-800">Global AI Assistant</p>
              <p className="text-xs text-gray-500">Context-aware across matters and documents</p>
            </div>
            <div className="flex items-center gap-2">
              <button className="rounded-md border border-gray-200 px-2 py-1 text-xs" onClick={createConversation}>New</button>
              <button className="rounded-md border border-gray-200 px-2 py-1 text-xs" onClick={() => setAssistantOpen(false)}>Close</button>
            </div>
          </div>

          <div className="grid grid-cols-[140px_1fr] flex-1 overflow-hidden">
            <div className="border-r border-gray-100 overflow-y-auto">
              {conversations.map((conv) => (
                <button
                  key={conv.id}
                  onClick={() => setConversationId(conv.id)}
                  className={`w-full border-b border-gray-50 px-3 py-2 text-left text-xs ${conversationId === conv.id ? 'bg-navy-50 text-navy-800' : 'text-gray-600'}`}
                >
                  <p className="truncate font-medium">{conv.title || 'Untitled Chat'}</p>
                </button>
              ))}
            </div>

            <div className="flex flex-col overflow-hidden">
              <div className="flex-1 overflow-y-auto p-3 space-y-3">
                {messages.length === 0 ? (
                  <div className="rounded-lg bg-gray-50 p-3 text-xs text-gray-600">
                    Try: @document MSA summarize indemnity risk. Or @matter Acme v. Orion list open risks.
                  </div>
                ) : (
                  messages.map((msg, idx) => (
                    <div key={idx} className={`rounded-lg px-3 py-2 text-sm ${msg.role === 'user' ? 'ml-6 bg-navy-800 text-white' : 'mr-6 bg-gray-100 text-gray-800'}`}>
                      {msg.content}
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleSubmit} className="border-t border-gray-100 p-3">
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  rows={3}
                  placeholder="Ask with full app context..."
                  className="w-full resize-none rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-navy-700"
                />
                <div className="mt-2 flex items-center justify-between text-xs text-gray-500">
                  <span>Supports @document and @matter commands</span>
                  <button disabled={loading} className="rounded-md bg-navy-800 px-3 py-1.5 text-white disabled:opacity-50">
                    {loading ? 'Thinking...' : 'Send'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </aside>
      )}
    </>
  );
}
