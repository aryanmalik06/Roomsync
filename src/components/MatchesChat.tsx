import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Building2,
  CheckCheck,
  Flag,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import type { AppRoute, ChatMessage, ListingItem, MatchItem } from '../types/roomsync.ts';
import { ProfileAvatar } from './AvatarOrVisual.tsx';

interface MatchesChatProps {
  onNavigate: (route: AppRoute) => void;
  onUnreadChange?: (count: number) => void;
}

export const MatchesChat: React.FC<MatchesChatProps> = ({
  onNavigate,
  onUnreadChange,
}) => {
  const { user, apiFetch, wsEvent } = useAuth();
  const [matches, setMatches] = useState<MatchItem[]>([]);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Share flat listing inside chat
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareableListings, setShareableListings] = useState<ListingItem[]>([]);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const loadMatches = useCallback(async () => {
    if (!user) return;
    try {
      const data = await apiFetch<{ matches: MatchItem[] }>('/api/matches');
      setMatches(data.matches);
      const totalUnread = data.matches.reduce((sum, m) => sum + m.unreadCount, 0);
      onUnreadChange?.(totalUnread);
      if (!selectedMatchId && data.matches.length > 0) {
        setSelectedMatchId(data.matches[0].matchId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load matches.');
    } finally {
      setLoading(false);
    }
  }, [apiFetch, user, selectedMatchId, onUnreadChange]);

  const loadMessages = useCallback(
    async (matchId: string) => {
      try {
        const data = await apiFetch<{ messages: ChatMessage[] }>(
          `/api/matches/${matchId}/messages`
        );
        setMessages(data.messages);
        setMatches((prev) =>
          prev.map((m) => (m.matchId === matchId ? { ...m, unreadCount: 0 } : m))
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load messages.');
      }
    },
    [apiFetch]
  );

  useEffect(() => {
    loadMatches();
  }, [loadMatches]);

  useEffect(() => {
    if (selectedMatchId) {
      loadMessages(selectedMatchId);
    }
  }, [selectedMatchId, loadMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  // Real-time WebSocket updates
  useEffect(() => {
    if (!wsEvent) return;
    if (wsEvent.type === 'message:new') {
      const incoming = wsEvent.message as ChatMessage;
      const matchId = String(wsEvent.matchId || '');
      if (matchId === selectedMatchId) {
        setMessages((prev) =>
          prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]
        );
      }
      loadMatches();
    } else if (wsEvent.type === 'messages:read') {
      const matchId = String(wsEvent.matchId || '');
      if (matchId === selectedMatchId) {
        setMessages((prev) => prev.map((m) => ({ ...m, isRead: true })));
      }
    } else if (wsEvent.type === 'match:created') {
      loadMatches();
    }
  }, [wsEvent, selectedMatchId, loadMatches]);

  const handleSend = async (e: React.FormEvent, sharedListingId?: string) => {
    e.preventDefault();
    if (!selectedMatchId) return;
    if (!draft.trim() && !sharedListingId) return;

    setSending(true);
    setError(null);
    try {
      const res = await apiFetch<{ message: ChatMessage }>(
        `/api/matches/${selectedMatchId}/messages`,
        {
          method: 'POST',
          body: JSON.stringify({
            content: draft.trim(),
            sharedListingId: sharedListingId || null,
          }),
        }
      );
      setMessages((prev) =>
        prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
      );
      setDraft('');
      setShowShareModal(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  const openShareListingPicker = async () => {
    setShowShareModal(true);
    try {
      const data = await apiFetch<{ listings: ListingItem[] }>('/api/listings');
      setShareableListings(data.listings.slice(0, 8));
    } catch {
      // ignore
    }
  };

  const handleBlockMatch = async (match: MatchItem) => {
    try {
      await apiFetch('/api/safety/report-block', {
        method: 'POST',
        body: JSON.stringify({
          targetUserId: match.partner.userId,
          actionType: 'block',
          reason: 'Blocked from chat',
        }),
      });
      setMatches((prev) => prev.filter((m) => m.matchId !== match.matchId));
      setSelectedMatchId(null);
      setMessages([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to block user.');
    }
  };

  const handleReportMatch = async (match: MatchItem) => {
    try {
      await apiFetch('/api/safety/report-block', {
        method: 'POST',
        body: JSON.stringify({
          targetUserId: match.partner.userId,
          actionType: 'report',
          reason: 'Reported from chat conversation',
        }),
      });
      setError('Safety report submitted. Thank you for keeping RoomSync safe.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit report.');
    }
  };

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-[#0F1E36]">
          Matches & Messaging
        </h1>
        <p className="text-sm text-slate-600 mt-2 mb-6">
          Sign in to view mutual matches and chat safely with compatible roommates.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('auth')}
          className="px-6 py-3 rounded-xl bg-[#0F1E36] text-white text-sm font-semibold cursor-pointer"
        >
          Sign In to Continue
        </button>
      </div>
    );
  }

  const activeMatch = matches.find((m) => m.matchId === selectedMatchId) || null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-6">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F1E36] tracking-tight">
          Matches & Messaging
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Only mutually matched members can message each other. Share flat listings and coordinate visits safely.
        </p>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-sm text-slate-500">
          Loading your matches...
        </div>
      ) : matches.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
          <h2 className="font-display text-lg font-semibold text-[#0F1E36]">
            No mutual matches yet
          </h2>
          <p className="text-sm text-slate-600 mt-1.5 max-w-md mx-auto">
            Head over to Discover Roommates and like compatible flatmates. Messaging unlocks immediately when both sides connect.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('discover')}
            className="mt-5 px-5 py-2.5 rounded-xl bg-[#0D9488] text-white text-sm font-semibold cursor-pointer"
          >
            Discover Roommates
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[540px]">
          {/* Matches Sidebar */}
          <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 divide-y divide-slate-100 max-h-[580px] overflow-y-auto">
            {matches.map((m) => {
              const isSelected = m.matchId === selectedMatchId;
              return (
                <button
                  key={m.matchId}
                  type="button"
                  onClick={() => setSelectedMatchId(m.matchId)}
                  className={`w-full text-left p-4 flex items-center gap-3.5 transition-colors cursor-pointer ${
                    isSelected ? 'bg-slate-100/90' : 'hover:bg-slate-50'
                  }`}
                >
                  <ProfileAvatar
                    src={m.partner.photoUrl}
                    name={m.partner.fullName}
                    className="w-12 h-12 rounded-xl text-sm"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-[#0F1E36] truncate">
                        {m.partner.fullName}
                      </span>
                      <span className="font-mono text-xs font-semibold tabular-nums text-[#0D9488] shrink-0">
                        {m.compatibilityScore}%
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 truncate mt-0.5">
                      {m.partner.preferredLocality}, {m.partner.city}
                      {m.partner.isDemo ? ' · Demo' : ''}
                    </div>
                    {m.lastMessage && (
                      <div className="text-xs text-slate-600 truncate mt-1">
                        {m.lastMessage.content}
                      </div>
                    )}
                  </div>
                  {m.unreadCount > 0 && (
                    <span className="font-mono text-xs font-bold text-white bg-[#0D9488] px-2 py-0.5 rounded-full shrink-0">
                      {m.unreadCount}
                    </span>
                  )}
                </button>
              );
            })}
          </aside>

          {/* Chat Thread */}
          <section className="lg:col-span-8 flex flex-col h-[580px]">
            {activeMatch ? (
              <>
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <ProfileAvatar
                      src={activeMatch.partner.photoUrl}
                      name={activeMatch.partner.fullName}
                      className="w-10 h-10 rounded-xl text-xs"
                    />
                    <div className="min-w-0">
                      <div className="font-display text-sm font-bold text-[#0F1E36] truncate">
                        {activeMatch.partner.fullName} ·{' '}
                        <span className="font-mono text-[#0D9488]">
                          {activeMatch.compatibilityScore}% Match
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        {activeMatch.partner.occupation} · ₹
                        {activeMatch.partner.monthlyBudget.toLocaleString('en-IN')}/mo
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleReportMatch(activeMatch)}
                      className="text-xs text-slate-500 hover:text-red-700 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      Report
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBlockMatch(activeMatch)}
                      className="text-xs text-slate-500 hover:text-red-700 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ShieldAlert className="w-3.5 h-3.5" />
                      Block
                    </button>
                  </div>
                </div>

                {/* Messages body */}
                <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#F8FAFC]">
                  {messages.length === 0 ? (
                    <div className="text-center py-12 text-xs text-slate-500">
                      Say hello to {activeMatch.partner.fullName.split(' ')[0]} and discuss preferred localities, move-in dates, or share a flat listing below.
                    </div>
                  ) : (
                    messages.map((msg) => {
                      const isMine = msg.senderId === user.id;
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${
                            isMine ? 'items-end' : 'items-start'
                          }`}
                        >
                          <div
                            className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${
                              isMine
                                ? 'bg-[#0F1E36] text-white'
                                : 'bg-white border border-slate-200 text-slate-800'
                            }`}
                          >
                            <p className="leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                            {msg.sharedListing && (
                              <div
                                className={`mt-2 p-2.5 rounded-xl border text-xs ${
                                  isMine
                                    ? 'bg-white/10 border-white/20 text-white'
                                    : 'bg-slate-50 border-slate-200 text-[#0F1E36]'
                                }`}
                              >
                                <div className="font-semibold">
                                  {msg.sharedListing.title}
                                </div>
                                <div className="opacity-85 mt-0.5 font-mono">
                                  {msg.sharedListing.propertyType} · ₹
                                  {msg.sharedListing.monthlyRent.toLocaleString('en-IN')}/mo ·{' '}
                                  {msg.sharedListing.locality}
                                </div>
                              </div>
                            )}
                          </div>
                          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-400 font-mono tabular-nums">
                            <span>
                              {new Date(msg.createdAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                            {isMine && (
                              <span className="inline-flex items-center gap-0.5">
                                <CheckCheck
                                  className={`w-3.5 h-3.5 ${
                                    msg.isRead ? 'text-[#0D9488]' : 'text-slate-400'
                                  }`}
                                />
                                {msg.isRead ? 'Read' : 'Sent'}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Composer */}
                <form
                  onSubmit={(e) => handleSend(e)}
                  className="p-4 border-t border-slate-200 bg-white flex items-center gap-2.5"
                >
                  <button
                    type="button"
                    title="Share a flat listing in chat"
                    onClick={openShareListingPicker}
                    className="p-2.5 rounded-xl border border-slate-300 text-[#0F1E36] hover:bg-slate-50 shrink-0 cursor-pointer"
                  >
                    <Building2 className="w-4 h-4 text-[#0D9488]" />
                  </button>
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={`Message ${activeMatch.partner.fullName.split(' ')[0]}...`}
                    className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
                  />
                  <button
                    type="submit"
                    disabled={sending || !draft.trim()}
                    className="px-4 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    Send
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-sm text-slate-500">
                Select a match to open the conversation.
              </div>
            )}
          </section>
        </div>
      )}

      {/* Share Flat Listing Modal */}
      {showShareModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 border border-slate-200 space-y-4 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#0F1E36]">
                Share a Flat Listing in Chat
              </h3>
              <button
                type="button"
                onClick={() => setShowShareModal(false)}
                className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="space-y-2.5">
              {shareableListings.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={(e) => handleSend(e, l.id)}
                  className="w-full text-left p-3.5 rounded-xl border border-slate-200 hover:border-[#0D9488] hover:bg-teal-50/40 transition-colors cursor-pointer"
                >
                  <div className="text-sm font-semibold text-[#0F1E36]">{l.title}</div>
                  <div className="text-xs text-slate-600 mt-0.5 font-mono">
                    {l.propertyType} · ₹{l.monthlyRent.toLocaleString('en-IN')}/mo · {l.locality}, {l.city}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
