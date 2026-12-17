import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  Eye,
  EyeOff,
  Heart,
  Loader2,
  Lock,
  MessageSquare,
  Plus,
  Play,
  Send,
  Trash2,
  Unlock,
} from 'lucide-react';
import {
  CommunityPost,
  DrawingObject,
  IndicatorId,
  Instrument,
  JournalEntry,
  PostBias,
  PostComment,
  Timeframe,
} from '../types/market';
import { INDICATOR_CATALOG } from '../utils/indicators';
import { formatPrice } from '../utils/marketData';
import {
  calculateJournalStats,
  calculatePositionSize,
  ECONOMIC_CALENDAR_EVENTS,
  validatePostDraft,
} from '../utils/workspaceTools';

interface CommunityPanelProps {
  isSignedIn: boolean;
  currentUid: string | null;
  currentSymbol: string;
  currentTimeframe: Timeframe;
  currentPrice: number;
  decimals: number;
  posts: CommunityPost[];
  postsLoading: boolean;
  postsError: string | null;
  likedPostIds: Record<string, boolean>;
  composerOpen: boolean;
  onSetComposerOpen: (open: boolean) => void;
  onOpenSignIn: () => void;
  onCreatePost: (draft: {
    symbol: string;
    timeframe: Timeframe;
    bias: PostBias;
    title: string;
    body: string;
    entryPrice: number;
    targetPrice: number;
    stopPrice: number;
  }) => Promise<string | null>;
  onDeletePost: (postId: string) => Promise<void>;
  onToggleLike: (post: CommunityPost) => Promise<void>;
  onLoadComments: (postId: string) => Promise<PostComment[]>;
  onAddComment: (postId: string, text: string) => Promise<string | null>;
  onLoadChartSetup: (symbol: string, timeframe: Timeframe) => void;
}

export const CommunityPanel: React.FC<CommunityPanelProps> = ({
  isSignedIn,
  currentUid,
  currentSymbol,
  currentTimeframe,
  currentPrice,
  decimals,
  posts,
  postsLoading,
  postsError,
  likedPostIds,
  composerOpen,
  onSetComposerOpen,
  onOpenSignIn,
  onCreatePost,
  onDeletePost,
  onToggleLike,
  onLoadComments,
  onAddComment,
  onLoadChartSetup,
}) => {
  const [biasFilter, setBiasFilter] = useState<'All' | PostBias>('All');
  const [symbolFilter, setSymbolFilter] = useState('');

  const [title, setTitle] = useState('');
  const [bias, setBias] = useState<PostBias>('Long');
  const [entryInput, setEntryInput] = useState(currentPrice.toFixed(decimals));
  const [targetInput, setTargetInput] = useState((currentPrice * 1.015).toFixed(decimals));
  const [stopInput, setStopInput] = useState((currentPrice * 0.992).toFixed(decimals));
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [openCommentsPostId, setOpenCommentsPostId] = useState<string | null>(null);
  const [commentsByPost, setCommentsByPost] = useState<Record<string, PostComment[]>>({});
  const [commentsLoadingId, setCommentsLoadingId] = useState<string | null>(null);
  const [commentInput, setCommentInput] = useState('');
  const [commentSubmitting, setCommentSubmitting] = useState(false);

  const lastSymbolRef = React.useRef(currentSymbol);
  useEffect(() => {
    if (lastSymbolRef.current !== currentSymbol) {
      lastSymbolRef.current = currentSymbol;
      setEntryInput(currentPrice.toFixed(decimals));
      setTargetInput((currentPrice * 1.015).toFixed(decimals));
      setStopInput((currentPrice * 0.992).toFixed(decimals));
    }
  }, [currentSymbol, decimals, currentPrice]);

  const filteredPosts = useMemo(() => {
    const q = symbolFilter.trim().toUpperCase();
    return posts.filter((p) => {
      if (biasFilter !== 'All' && p.bias !== biasFilter) return false;
      if (q && !p.symbol.toUpperCase().includes(q) && !p.title.toUpperCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [biasFilter, posts, symbolFilter]);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onOpenSignIn();
      return;
    }

    const entryPrice = Number(entryInput);
    const targetPrice = Number(targetInput || 0);
    const stopPrice = Number(stopInput || 0);
    const check = validatePostDraft({
      title,
      body,
      bias,
      entryPrice,
      targetPrice,
      stopPrice,
    });
    if (!check.valid) {
      setFormError(check.error ?? 'Check your post fields.');
      return;
    }

    setSubmitting(true);
    setFormError(null);
    const err = await onCreatePost({
      symbol: currentSymbol,
      timeframe: currentTimeframe,
      bias,
      title: title.trim(),
      body: body.trim(),
      entryPrice,
      targetPrice,
      stopPrice,
    });
    setSubmitting(false);

    if (err) {
      setFormError(err);
    } else {
      setTitle('');
      setBody('');
      onSetComposerOpen(false);
    }
  };

  const handleToggleComments = async (postId: string) => {
    if (openCommentsPostId === postId) {
      setOpenCommentsPostId(null);
      return;
    }
    setOpenCommentsPostId(postId);
    setCommentsLoadingId(postId);
    const list = await onLoadComments(postId);
    setCommentsByPost((prev) => ({ ...prev, [postId]: list }));
    setCommentsLoadingId(null);
  };

  const handleSubmitComment = async (postId: string) => {
    if (!isSignedIn) {
      onOpenSignIn();
      return;
    }
    const clean = commentInput.trim();
    if (!clean) return;
    setCommentSubmitting(true);
    const err = await onAddComment(postId, clean);
    setCommentSubmitting(false);
    if (!err) {
      setCommentInput('');
      const refreshed = await onLoadComments(postId);
      setCommentsByPost((prev) => ({ ...prev, [postId]: refreshed }));
    }
  };

  return (
    <div className="p-3 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-[#8A8D98]">
          {posts.length} shared setups
        </span>
        <button
          type="button"
          onClick={() => onSetComposerOpen(!composerOpen)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#2962FF] hover:bg-[#1E53E5] text-white text-xs font-semibold transition-colors whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{composerOpen ? 'Close' : 'New Post'}</span>
        </button>
      </div>

      {composerOpen && (
        <form
          onSubmit={handlePublish}
          className="p-3 rounded-lg border border-[#2A2B30] bg-[#1C1D22] space-y-2.5"
        >
          <div className="flex items-center justify-between text-[11px] text-[#9BA1AE]">
            <span>
              Publishing on <strong className="text-white">{currentSymbol}</strong> · {currentTimeframe}
            </span>
            {!isSignedIn && (
              <button
                type="button"
                onClick={onOpenSignIn}
                className="text-[#60A5FA] hover:underline font-medium"
              >
                Sign in to post
              </button>
            )}
          </div>

          <div>
            <label htmlFor="post-title" className="block text-[11px] text-[#8A8D98] mb-1">
              Setup Title
            </label>
            <input
              id="post-title"
              type="text"
              maxLength={100}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`${currentSymbol} liquidity sweep & breakout`}
              className="w-full rounded border border-[#2A2B30] bg-[#131315] px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#2962FF]"
            />
          </div>

          <div className="grid grid-cols-3 gap-1 p-1 rounded bg-[#131315]">
            {(['Long', 'Short', 'Neutral'] as PostBias[]).map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBias(b)}
                className={`py-1 rounded text-[11px] font-semibold transition-colors ${
                  bias === b
                    ? b === 'Long'
                      ? 'bg-[#089981] text-white'
                      : b === 'Short'
                        ? 'bg-[#F23645] text-white'
                        : 'bg-[#2962FF] text-white'
                    : 'text-[#8A8D98] hover:text-white'
                }`}
              >
                {b}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <div>
              <label htmlFor="post-entry" className="block text-[10px] text-[#8A8D98] mb-0.5">
                Entry
              </label>
              <input
                id="post-entry"
                type="number"
                step="any"
                value={entryInput}
                onChange={(e) => setEntryInput(e.target.value)}
                className="w-full rounded border border-[#2A2B30] bg-[#131315] px-2 py-1 text-[11px] font-mono-tabular text-white focus:outline-none focus:border-[#2962FF]"
              />
            </div>
            <div>
              <label htmlFor="post-target" className="block text-[10px] text-[#8A8D98] mb-0.5">
                Target
              </label>
              <input
                id="post-target"
                type="number"
                step="any"
                value={targetInput}
                onChange={(e) => setTargetInput(e.target.value)}
                className="w-full rounded border border-[#2A2B30] bg-[#131315] px-2 py-1 text-[11px] font-mono-tabular text-white focus:outline-none focus:border-[#2962FF]"
              />
            </div>
            <div>
              <label htmlFor="post-stop" className="block text-[10px] text-[#8A8D98] mb-0.5">
                Stop
              </label>
              <input
                id="post-stop"
                type="number"
                step="any"
                value={stopInput}
                onChange={(e) => setStopInput(e.target.value)}
                className="w-full rounded border border-[#2A2B30] bg-[#131315] px-2 py-1 text-[11px] font-mono-tabular text-white focus:outline-none focus:border-[#2962FF]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="post-body" className="block text-[11px] text-[#8A8D98] mb-1">
              Analysis & Triggers
            </label>
            <textarea
              id="post-body"
              rows={3}
              maxLength={1200}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Outline structure, invalidation, and key liquidity zones..."
              className="w-full rounded border border-[#2A2B30] bg-[#131315] px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#2962FF] resize-none"
            />
          </div>

          {formError && (
            <p role="alert" className="text-[11px] text-[#F23645]">
              {formError}
            </p>
          )}

          {isSignedIn ? (
            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-1.5 py-2 rounded bg-[#2962FF] hover:bg-[#1E53E5] disabled:opacity-60 text-white text-xs font-semibold transition-colors"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{submitting ? 'Publishing...' : 'Publish Post'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenSignIn}
              className="w-full py-2 rounded bg-white text-[#131315] hover:bg-slate-200 text-xs font-semibold transition-colors"
            >
              Sign In with Google to Publish
            </button>
          )}
        </form>
      )}

      {/* Search & Bias Filter */}
      <div className="space-y-2">
        <input
          type="text"
          value={symbolFilter}
          onChange={(e) => setSymbolFilter(e.target.value)}
          placeholder="Filter posts by symbol or title..."
          aria-label="Filter community posts"
          className="w-full rounded border border-[#2A2B30] bg-[#1C1D22] px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#2962FF]"
        />
        <div className="grid grid-cols-4 gap-1 p-1 rounded bg-[#1C1D22]">
          {(['All', 'Long', 'Short', 'Neutral'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setBiasFilter(tab)}
              className={`py-1 rounded text-[11px] font-medium transition-colors ${
                biasFilter === tab
                  ? 'bg-[#2A2B30] text-white'
                  : 'text-[#8A8D98] hover:text-white'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {postsError && (
        <div role="alert" className="p-2.5 rounded border border-[#F23645]/40 bg-[#F23645]/10 text-[11px] text-[#FCA5A5]">
          {postsError}
        </div>
      )}

      {postsLoading ? (
        <div className="space-y-2 py-2">
          <div className="h-20 rounded border border-[#2A2B30] bg-[#1C1D22] animate-pulse" />
          <div className="h-20 rounded border border-[#2A2B30] bg-[#1C1D22] animate-pulse" />
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="py-6 text-center space-y-2 border border-[#2A2B30] rounded-lg bg-[#1C1D22]/50 px-3">
          <p className="text-xs text-[#9BA1AE]">
            No community chart posts match this filter yet.
          </p>
          <button
            type="button"
            onClick={() => onSetComposerOpen(true)}
            className="text-xs font-semibold text-[#60A5FA] hover:underline"
          >
            Publish the first setup
          </button>
        </div>
      ) : (
        <div className="divide-y divide-[#2A2B30]">
          {filteredPosts.map((post) => {
            const liked = Boolean(likedPostIds[post.id]);
            const commentsOpen = openCommentsPostId === post.id;
            const postComments = commentsByPost[post.id] ?? [];

            return (
              <article key={post.id} className="py-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="text-xs font-semibold text-white leading-snug">
                      {post.title}
                    </h4>
                    <div className="text-[11px] text-[#8A8D98] mt-0.5 flex flex-wrap items-center gap-1">
                      <span>{post.authorName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#D1D4DC] font-medium">{post.symbol}</span>
                      <span aria-hidden="true">·</span>
                      <span>{post.timeframe}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-semibold ${
                          post.bias === 'Long'
                            ? 'text-[#089981]'
                            : post.bias === 'Short'
                              ? 'text-[#F23645]'
                              : 'text-[#60A5FA]'
                        }`}
                      >
                        {post.bias}
                      </span>
                    </div>
                  </div>
                  {currentUid && post.authorId === currentUid && (
                    <button
                      type="button"
                      onClick={() => onDeletePost(post.id)}
                      aria-label={`Delete post ${post.title}`}
                      className="p-1 rounded text-[#8A8D98] hover:text-[#F23645]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <p className="text-xs text-[#B8BCC6] leading-relaxed whitespace-pre-wrap">
                  {post.body}
                </p>

                <div className="grid grid-cols-3 gap-2 text-[11px] font-mono-tabular pt-1">
                  <div>
                    <span className="text-[#8A8D98] block text-[10px]">Entry</span>
                    <span className="text-white">{formatPrice(post.entryPrice, decimals)}</span>
                  </div>
                  <div>
                    <span className="text-[#8A8D98] block text-[10px]">Target</span>
                    <span className="text-[#089981]">{formatPrice(post.targetPrice, decimals)}</span>
                  </div>
                  <div>
                    <span className="text-[#8A8D98] block text-[10px]">Stop</span>
                    <span className="text-[#F23645]">{formatPrice(post.stopPrice, decimals)}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => (isSignedIn ? onToggleLike(post) : onOpenSignIn())}
                      className={`inline-flex items-center gap-1 text-[11px] font-mono-tabular transition-colors ${
                        liked ? 'text-[#F23645]' : 'text-[#8A8D98] hover:text-white'
                      }`}
                    >
                      <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-current' : ''}`} />
                      <span>{post.likesCount}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleComments(post.id)}
                      className="inline-flex items-center gap-1 text-[11px] font-mono-tabular text-[#8A8D98] hover:text-white transition-colors"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>{post.commentsCount}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onLoadChartSetup(post.symbol, post.timeframe)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#60A5FA] hover:underline whitespace-nowrap"
                  >
                    <span>Load on Chart</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                </div>

                {commentsOpen && (
                  <div className="pt-2 space-y-2 border-t border-[#2A2B30]/70">
                    {commentsLoadingId === post.id ? (
                      <p className="text-[11px] text-[#8A8D98]">Loading comments...</p>
                    ) : postComments.length === 0 ? (
                      <p className="text-[11px] text-[#8A8D98]">No comments yet.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {postComments.map((c) => (
                          <div key={c.id} className="text-[11px]">
                            <span className="font-semibold text-white">{c.authorName}: </span>
                            <span className="text-[#B8BCC6]">{c.text}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        maxLength={500}
                        value={commentInput}
                        onChange={(e) => setCommentInput(e.target.value)}
                        placeholder={isSignedIn ? 'Add a comment...' : 'Sign in to comment'}
                        className="flex-1 rounded border border-[#2A2B30] bg-[#1C1D22] px-2 py-1 text-[11px] text-white focus:outline-none focus:border-[#2962FF]"
                      />
                      <button
                        type="button"
                        disabled={commentSubmitting}
                        onClick={() => handleSubmitComment(post.id)}
                        aria-label="Send comment"
                        className="p-1.5 rounded bg-[#2962FF] hover:bg-[#1E53E5] text-white disabled:opacity-50"
                      >
                        <Send className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface JournalPanelProps {
  isSignedIn: boolean;
  currentSymbol: string;
  currentTimeframe: Timeframe;
  currentPrice: number;
  decimals: number;
  entries: JournalEntry[];
  onOpenSignIn: () => void;
  onAddEntry: (entry: {
    symbol: string;
    timeframe: Timeframe;
    side: 'buy' | 'sell';
    quantity: number;
    entryPrice: number;
    exitPrice: number;
    pnl: number;
    notes: string;
  }) => Promise<void>;
  onDeleteEntry: (id: string) => Promise<void>;
  onReplayEntry: (symbol: string, timeframe: Timeframe) => void;
}

export const JournalPanel: React.FC<JournalPanelProps> = ({
  isSignedIn,
  currentSymbol,
  currentTimeframe,
  currentPrice,
  decimals,
  entries,
  onOpenSignIn,
  onAddEntry,
  onDeleteEntry,
  onReplayEntry,
}) => {
  const [formOpen, setFormOpen] = useState(false);
  const [side, setSide] = useState<'buy' | 'sell'>('buy');
  const [qty, setQty] = useState('1');
  const [entryPrice, setEntryPrice] = useState(currentPrice.toFixed(decimals));
  const [exitPrice, setExitPrice] = useState((currentPrice * 1.006).toFixed(decimals));
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const stats = useMemo(() => calculateJournalStats(entries), [entries]);

  const handleLogTrade = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = Math.max(0.01, Number(qty) || 1);
    const ent = Number(entryPrice) || currentPrice;
    const ext = Number(exitPrice) || currentPrice;
    const diff = ext - ent;
    const pnl = side === 'buy' ? diff * q : -diff * q;

    setSaving(true);
    await onAddEntry({
      symbol: currentSymbol,
      timeframe: currentTimeframe,
      side,
      quantity: q,
      entryPrice: ent,
      exitPrice: ext,
      pnl: Number(pnl.toFixed(2)),
      notes: notes.trim(),
    });
    setSaving(false);
    setNotes('');
    setFormOpen(false);
  };

  return (
    <div className="p-3 space-y-3">
      {!isSignedIn && (
        <div className="flex items-center justify-between gap-2 p-2.5 rounded border border-[#2A2B30] bg-[#1C1D22] text-[11px]">
          <span className="text-[#9BA1AE]">Guest mode (local only)</span>
          <button
            type="button"
            onClick={onOpenSignIn}
            className="text-[#60A5FA] font-semibold hover:underline whitespace-nowrap"
          >
            Sign in to sync
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 pb-3 border-b border-[#2A2B30] text-xs">
        <div>
          <div className="text-[11px] text-[#8A8D98]">Net P&L</div>
          <div
            className={`font-mono-tabular font-semibold mt-0.5 ${
              stats.netPnl >= 0 ? 'text-[#089981]' : 'text-[#F23645]'
            }`}
          >
            {stats.netPnl >= 0 ? '+' : '-'}${Math.abs(stats.netPnl).toFixed(2)}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[11px] text-[#8A8D98]">Win Rate</div>
          <div className="font-mono-tabular font-semibold text-white mt-0.5">
            {stats.winRate.toFixed(1)}% ({stats.winCount}/{stats.totalTrades})
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-white">Trade Log</span>
        <button
          type="button"
          onClick={() => setFormOpen(!formOpen)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#2962FF] hover:bg-[#1E53E5] text-white text-xs font-semibold transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{formOpen ? 'Cancel' : 'Log Trade'}</span>
        </button>
      </div>

      {formOpen && (
        <form
          onSubmit={handleLogTrade}
          className="p-3 rounded-lg border border-[#2A2B30] bg-[#1C1D22] space-y-2.5"
        >
          <div className="grid grid-cols-2 gap-1 p-1 rounded bg-[#131315]">
            <button
              type="button"
              onClick={() => setSide('buy')}
              className={`py-1 rounded text-xs font-semibold ${
                side === 'buy' ? 'bg-[#089981] text-white' : 'text-[#8A8D98]'
              }`}
            >
              Long
            </button>
            <button
              type="button"
              onClick={() => setSide('sell')}
              className={`py-1 rounded text-xs font-semibold ${
                side === 'sell' ? 'bg-[#F23645] text-white' : 'text-[#8A8D98]'
              }`}
            >
              Short
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <div>
              <label htmlFor="j-qty" className="block text-[10px] text-[#8A8D98] mb-0.5">
                Qty
              </label>
              <input
                id="j-qty"
                type="number"
                step="any"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="w-full rounded border border-[#2A2B30] bg-[#131315] px-2 py-1 text-[11px] font-mono-tabular text-white"
              />
            </div>
            <div>
              <label htmlFor="j-entry" className="block text-[10px] text-[#8A8D98] mb-0.5">
                Entry
              </label>
              <input
                id="j-entry"
                type="number"
                step="any"
                value={entryPrice}
                onChange={(e) => setEntryPrice(e.target.value)}
                className="w-full rounded border border-[#2A2B30] bg-[#131315] px-2 py-1 text-[11px] font-mono-tabular text-white"
              />
            </div>
            <div>
              <label htmlFor="j-exit" className="block text-[10px] text-[#8A8D98] mb-0.5">
                Exit
              </label>
              <input
                id="j-exit"
                type="number"
                step="any"
                value={exitPrice}
                onChange={(e) => setExitPrice(e.target.value)}
                className="w-full rounded border border-[#2A2B30] bg-[#131315] px-2 py-1 text-[11px] font-mono-tabular text-white"
              />
            </div>
          </div>

          <input
            type="text"
            maxLength={800}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Setup notes, execution grade..."
            className="w-full rounded border border-[#2A2B30] bg-[#131315] px-2.5 py-1.5 text-xs text-white"
          />

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2 rounded bg-[#2962FF] hover:bg-[#1E53E5] text-white text-xs font-semibold"
          >
            {saving ? 'Saving...' : 'Save Journal Entry'}
          </button>
        </form>
      )}

      {entries.length === 0 ? (
        <p className="text-xs text-[#8A8D98] py-6 text-center border border-[#2A2B30] rounded bg-[#1C1D22]/40 px-3">
          No logged trades yet. Close a paper trade or click Log Trade.
        </p>
      ) : (
        <div className="divide-y divide-[#2A2B30]">
          {entries.map((entry) => {
            const win = entry.pnl >= 0;
            return (
              <div key={entry.id} className="py-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="font-semibold">
                    <span className={entry.side === 'buy' ? 'text-[#089981]' : 'text-[#F23645]'}>
                      {entry.side === 'buy' ? 'LONG' : 'SHORT'}
                    </span>{' '}
                    <span className="text-white">{entry.symbol}</span>{' '}
                    <span className="font-normal text-[#8A8D98]">· {entry.timeframe}</span>
                  </div>
                  <span className={`font-mono-tabular font-semibold ${win ? 'text-[#089981]' : 'text-[#F23645]'}`}>
                    {win ? '+' : '-'}${Math.abs(entry.pnl).toFixed(2)}
                  </span>
                </div>

                <div className="text-[11px] font-mono-tabular text-[#8A8D98]">
                  {formatPrice(entry.entryPrice, decimals)} → {formatPrice(entry.exitPrice, decimals)} (×{entry.quantity})
                </div>

                {entry.notes && (
                  <p className="text-[11px] text-[#B8BCC6]">{entry.notes}</p>
                )}

                <div className="flex items-center justify-between pt-0.5">
                  <button
                    type="button"
                    onClick={() => onReplayEntry(entry.symbol, entry.timeframe)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#60A5FA] hover:underline"
                  >
                    <Play className="w-3 h-3" />
                    <span>Replay Setup</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteEntry(entry.id)}
                    aria-label={`Delete journal entry ${entry.symbol}`}
                    className="p-1 text-[#8A8D98] hover:text-[#F23645]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const CalendarPanel: React.FC = () => {
  const [impactFilter, setImpactFilter] = useState<'All' | 'High'>('All');
  const [currencyFilter, setCurrencyFilter] = useState<string>('All');

  const items = useMemo(
    () =>
      ECONOMIC_CALENDAR_EVENTS.filter((ev) => {
        if (impactFilter === 'High' && ev.impact !== 'High') return false;
        if (currencyFilter !== 'All' && ev.currency !== currencyFilter) return false;
        return true;
      }),
    [currencyFilter, impactFilter]
  );

  return (
    <div className="p-3 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="grid grid-cols-2 gap-1 p-1 rounded bg-[#1C1D22] flex-1">
          {(['All', 'High'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setImpactFilter(lvl)}
              className={`py-1 rounded text-[11px] font-medium ${
                impactFilter === lvl ? 'bg-[#2A2B30] text-white' : 'text-[#8A8D98]'
              }`}
            >
              {lvl === 'High' ? 'High Impact' : 'All Impact'}
            </button>
          ))}
        </div>
        <select
          aria-label="Filter calendar by currency"
          value={currencyFilter}
          onChange={(e) => setCurrencyFilter(e.target.value)}
          className="rounded border border-[#2A2B30] bg-[#1C1D22] px-2 py-1.5 text-xs text-white focus:outline-none"
        >
          <option value="All">All</option>
          <option value="USD">USD</option>
          <option value="EUR">EUR</option>
          <option value="GBP">GBP</option>
          <option value="JPY">JPY</option>
          <option value="XAU">XAU</option>
        </select>
      </div>

      <div className="divide-y divide-[#2A2B30]">
        {items.map((ev) => (
          <div key={ev.id} className="py-2.5 space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-mono-tabular text-[#8A8D98] flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                {ev.timeLabel} · {ev.currency}
              </span>
              <span
                className={`font-semibold ${
                  ev.impact === 'High'
                    ? 'text-[#F23645]'
                    : ev.impact === 'Medium'
                      ? 'text-amber-400'
                      : 'text-[#8A8D98]'
                }`}
              >
                {ev.impact}
              </span>
            </div>
            <div className="text-xs font-medium text-white">{ev.title}</div>
            <div className="flex items-center gap-4 text-[11px] font-mono-tabular text-[#8A8D98]">
              <span>Forecast: <strong className="text-[#D1D4DC]">{ev.forecast}</strong></span>
              <span>Prev: {ev.previous}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

interface LotCalculatorPanelProps {
  instrument: Instrument;
  currentPrice: number;
}

export const LotCalculatorPanel: React.FC<LotCalculatorPanelProps> = ({
  instrument,
  currentPrice,
}) => {
  const defaultContract =
    instrument.category === 'Forex' ? 100_000 : instrument.symbol === 'XAUUSD' ? 100 : 1;

  const [balance, setBalance] = useState('10000');
  const [riskPct, setRiskPct] = useState('1');
  const [entry, setEntry] = useState(currentPrice.toFixed(instrument.decimals));
  const [stop, setStop] = useState((currentPrice * 0.995).toFixed(instrument.decimals));
  const [contractSize, setContractSize] = useState(String(defaultContract));

  const lastCalcSymbolRef = React.useRef(instrument.symbol);
  useEffect(() => {
    if (lastCalcSymbolRef.current !== instrument.symbol) {
      lastCalcSymbolRef.current = instrument.symbol;
      setEntry(currentPrice.toFixed(instrument.decimals));
      setStop((currentPrice * 0.995).toFixed(instrument.decimals));
      setContractSize(
        String(
          instrument.category === 'Forex' ? 100_000 : instrument.symbol === 'XAUUSD' ? 100 : 1
        )
      );
    }
  }, [instrument.category, instrument.decimals, instrument.symbol, currentPrice]);

  const result = useMemo(
    () =>
      calculatePositionSize({
        accountBalance: Number(balance),
        riskPercent: Number(riskPct),
        entryPrice: Number(entry),
        stopPrice: Number(stop),
        contractSize: Number(contractSize),
      }),
    [balance, contractSize, entry, riskPct, stop]
  );

  return (
    <div className="p-3.5 space-y-3.5">
      <div className="text-xs text-[#8A8D98]">
        Sizing for <strong className="text-white">{instrument.symbol}</strong>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor="calc-balance" className="block text-[11px] text-[#8A8D98] mb-1">
            Balance ($)
          </label>
          <input
            id="calc-balance"
            type="number"
            step="any"
            value={balance}
            onChange={(e) => setBalance(e.target.value)}
            className="w-full rounded border border-[#2A2B30] bg-[#1C1D22] px-2.5 py-1.5 text-xs font-mono-tabular text-white"
          />
        </div>
        <div>
          <label htmlFor="calc-risk" className="block text-[11px] text-[#8A8D98] mb-1">
            Risk (%)
          </label>
          <input
            id="calc-risk"
            type="number"
            step="any"
            value={riskPct}
            onChange={(e) => setRiskPct(e.target.value)}
            className="w-full rounded border border-[#2A2B30] bg-[#1C1D22] px-2.5 py-1.5 text-xs font-mono-tabular text-white"
          />
        </div>
        <div>
          <label htmlFor="calc-entry" className="block text-[11px] text-[#8A8D98] mb-1">
            Entry Price
          </label>
          <input
            id="calc-entry"
            type="number"
            step="any"
            value={entry}
            onChange={(e) => setEntry(e.target.value)}
            className="w-full rounded border border-[#2A2B30] bg-[#1C1D22] px-2.5 py-1.5 text-xs font-mono-tabular text-white"
          />
        </div>
        <div>
          <label htmlFor="calc-stop" className="block text-[11px] text-[#8A8D98] mb-1">
            Stop Loss
          </label>
          <input
            id="calc-stop"
            type="number"
            step="any"
            value={stop}
            onChange={(e) => setStop(e.target.value)}
            className="w-full rounded border border-[#2A2B30] bg-[#1C1D22] px-2.5 py-1.5 text-xs font-mono-tabular text-white"
          />
        </div>
      </div>

      <div>
        <label htmlFor="calc-contract" className="block text-[11px] text-[#8A8D98] mb-1">
          Units per 1.00 Lot
        </label>
        <input
          id="calc-contract"
          type="number"
          step="any"
          value={contractSize}
          onChange={(e) => setContractSize(e.target.value)}
          className="w-full rounded border border-[#2A2B30] bg-[#1C1D22] px-2.5 py-1.5 text-xs font-mono-tabular text-white"
        />
      </div>

      <div className="pt-3 border-t border-[#2A2B30] space-y-2 text-xs">
        <div className="flex justify-between">
          <span className="text-[#8A8D98]">Risk Amount</span>
          <span className="font-mono-tabular font-semibold text-[#F23645]">
            ${result.riskAmount.toFixed(2)}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#8A8D98]">Stop Distance</span>
          <span className="font-mono-tabular text-white">
            {formatPrice(result.stopDistance, instrument.decimals)}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#8A8D98]">Recommended Lots</span>
          <span className="font-mono-tabular font-semibold text-[#60A5FA]">
            {result.lots.toFixed(2)} lots
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#8A8D98]">Position Units</span>
          <span className="font-mono-tabular text-white">
            {result.units.toFixed(2)}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#8A8D98]">2:1 Target Price</span>
          <span className="font-mono-tabular font-semibold text-[#089981]">
            {formatPrice(result.targetAt2R, instrument.decimals)}
          </span>
        </div>
      </div>
    </div>
  );
};

interface ObjectTreePanelProps {
  currentSymbol: string;
  activeIndicators: IndicatorId[];
  drawings: DrawingObject[];
  drawingsLocked: boolean;
  onToggleIndicator: (id: IndicatorId) => void;
  onToggleDrawingVisibility: (id: string) => void;
  onDeleteDrawing: (id: string) => void;
  onToggleLockDrawings: () => void;
  onClearDrawings: () => void;
}

const TOOL_LABELS: Record<DrawingObject['tool'], string> = {
  trendline: 'Trend Line',
  hline: 'Horizontal Line',
  vline: 'Vertical Line',
  fib: 'Fib Retracement',
  pattern: 'XABCD Pattern',
  longshort: 'Long / Short Position',
  rect: 'Rectangle Zone',
  text: 'Text Note',
  sticker: 'Chart Marker',
  brush: 'Brush Stroke',
  range: 'Price Range',
};

export const ObjectTreePanel: React.FC<ObjectTreePanelProps> = ({
  currentSymbol,
  activeIndicators,
  drawings,
  drawingsLocked,
  onToggleIndicator,
  onToggleDrawingVisibility,
  onDeleteDrawing,
  onToggleLockDrawings,
  onClearDrawings,
}) => {
  const symbolDrawings = drawings.filter((d) => d.symbol === currentSymbol);

  return (
    <div className="p-3 space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-white">
          {currentSymbol} Objects
        </span>
        <button
          type="button"
          onClick={onToggleLockDrawings}
          className="inline-flex items-center gap-1 text-[11px] text-[#9BA1AE] hover:text-white"
        >
          {drawingsLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
          <span>{drawingsLocked ? 'Locked' : 'Unlocked'}</span>
        </button>
      </div>

      {/* Active Indicators */}
      <div className="space-y-1.5">
        <h4 className="text-[11px] font-semibold text-[#8A8D98]">
          Indicators ({activeIndicators.length})
        </h4>
        {activeIndicators.length === 0 ? (
          <p className="text-[11px] text-[#6B7280]">No indicators active on chart.</p>
        ) : (
          <div className="divide-y divide-[#2A2B30] border border-[#2A2B30] rounded bg-[#1C1D22]">
            {activeIndicators.map((id) => {
              const def = INDICATOR_CATALOG.find((d) => d.id === id);
              return (
                <div key={id} className="flex items-center justify-between px-2.5 py-2 text-xs">
                  <span className="text-white truncate">{def?.name ?? id}</span>
                  <button
                    type="button"
                    onClick={() => onToggleIndicator(id)}
                    aria-label={`Remove indicator ${def?.name ?? id}`}
                    className="p-1 text-[#8A8D98] hover:text-[#F23645]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Active Drawings */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <h4 className="text-[11px] font-semibold text-[#8A8D98]">
            Drawings ({symbolDrawings.length})
          </h4>
          {symbolDrawings.length > 0 && !drawingsLocked && (
            <button
              type="button"
              onClick={onClearDrawings}
              className="text-[11px] text-[#F23645] hover:underline"
            >
              Clear All
            </button>
          )}
        </div>

        {symbolDrawings.length === 0 ? (
          <p className="text-[11px] text-[#6B7280]">
            Use the left drawing toolbar to add lines, zones, patterns, or markers.
          </p>
        ) : (
          <div className="divide-y divide-[#2A2B30] border border-[#2A2B30] rounded bg-[#1C1D22]">
            {symbolDrawings.map((d) => (
              <div key={d.id} className="flex items-center justify-between px-2.5 py-2 text-xs">
                <span className={`truncate ${d.hidden ? 'text-[#6B7280] line-through' : 'text-white'}`}>
                  {TOOL_LABELS[d.tool]}
                  {d.text ? `: ${d.text}` : ''}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleDrawingVisibility(d.id)}
                    aria-label={d.hidden ? `Show ${TOOL_LABELS[d.tool]}` : `Hide ${TOOL_LABELS[d.tool]}`}
                    className="p-1 text-[#8A8D98] hover:text-white"
                  >
                    {d.hidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    disabled={drawingsLocked}
                    onClick={() => onDeleteDrawing(d.id)}
                    aria-label={`Delete ${TOOL_LABELS[d.tool]}`}
                    className="p-1 text-[#8A8D98] hover:text-[#F23645] disabled:opacity-30"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
