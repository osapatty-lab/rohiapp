import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { ThumbsUp, ThumbsDown, Reply, Flag, Send } from 'lucide-react';
import { postComment, reactToComment, fetchCommunityFeed } from '../../store/slices/communitySlice';
import { addToast } from '../../store/slices/uiSlice';
import ReportModal from './ReportModal';

function renderWithMentions(text) {
  return String(text || '').split(/(@[a-zA-Z0-9_.-]+)/g).map((part, idx) =>
    part.startsWith('@') ? (
      <span key={idx} className="font-semibold text-primary">
        {part}
      </span>
    ) : (
      part
    )
  );
}

function CommentItem({ comment, devotionId, onReport, depth = 0 }) {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState('');

  const handleReact = (reactionType) => {
    if (!user) {
      dispatch(addToast({ type: 'info', message: 'Sign in to react to comments.' }));
      return;
    }
    dispatch(reactToComment({ commentId: comment.id, reactionType }));
  };

  const handleReply = async (e) => {
    e.preventDefault();
    if (!user) {
      dispatch(addToast({ type: 'info', message: 'Sign in to reply.' }));
      return;
    }
    if (!replyText.trim()) return;
    await dispatch(postComment({ devotionId: devotionId || comment.devotion_id, content: replyText.trim(), parentId: comment.id }));
    setReplyText('');
    setReplyOpen(false);
  };

  return (
    <div className={depth > 0 ? 'ml-6 mt-3 border-l-2 border-primary/20 pl-4' : ''}>
      <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
              {(comment.username || 'U')[0].toUpperCase()}
            </span>
            <div>
              <p className="text-xs font-bold text-ink dark:text-white">@{comment.username}</p>
              {comment.devotion_title && depth === 0 && (
                <p className="text-[11px] text-slate-400">on {comment.devotion_title}</p>
              )}
            </div>
          </div>
          <span className="text-[11px] text-slate-400">
            {new Date(comment.created_at).toLocaleDateString()}
          </span>
        </div>

        <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
          {renderWithMentions(comment.content)}
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
          <button
            type="button"
            onClick={() => handleReact('like')}
            className={`inline-flex items-center gap-1 font-medium transition ${
              comment.user_reaction === 'like' ? 'text-primary' : 'text-slate-500 hover:text-primary'
            }`}
          >
            <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
            {comment.likes_count || 0}
          </button>
          <button
            type="button"
            onClick={() => handleReact('dislike')}
            className={`inline-flex items-center gap-1 font-medium transition ${
              comment.user_reaction === 'dislike' ? 'text-accent' : 'text-slate-500 hover:text-accent'
            }`}
          >
            <ThumbsDown className="h-3.5 w-3.5" aria-hidden="true" />
            {comment.dislikes_count || 0}
          </button>
          <button
            type="button"
            onClick={() => setReplyOpen((v) => !v)}
            className="inline-flex items-center gap-1 font-medium text-slate-500 hover:text-primary"
          >
            <Reply className="h-3.5 w-3.5" aria-hidden="true" />
            Reply
          </button>
          <button
            type="button"
            onClick={() => onReport(comment)}
            className="ml-auto inline-flex items-center gap-1 text-slate-400 hover:text-rose-500"
            aria-label="Report comment"
          >
            <Flag className="h-3.5 w-3.5" aria-hidden="true" />
            Report
          </button>
        </div>

        {replyOpen && (
          <form onSubmit={handleReply} className="mt-3 flex gap-2">
            <input
              id={`reply-comment-${comment.id}`}
              name={`reply-${comment.id}`}
              type="text"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder={`Reply to @${comment.username}...`}
              className="input py-2 text-xs"
            />
            <button type="submit" className="btn-primary py-2 text-xs">
              Post
            </button>
          </form>
        )}
      </div>

      {comment.replies?.length > 0 && (
        <div>
          {comment.replies.map((reply) => (
            <CommentItem
              key={reply.id}
              comment={reply}
              devotionId={devotionId}
              onReport={onReport}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function CommentThread({ comments = [], devotionId, prompt }) {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const [content, setContent] = useState('');
  const [reportTarget, setReportTarget] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      dispatch(addToast({ type: 'info', message: 'Sign in to join the discussion.' }));
      return;
    }
    if (!content.trim() || !devotionId) return;
    await dispatch(postComment({ devotionId, content: content.trim() }));
    setContent('');
    dispatch(addToast({ type: 'success', message: 'Comment posted!' }));
  };

  return (
    <section className="card p-5" aria-label="Discussion thread">
      <h3 className="text-base font-bold text-ink dark:text-white">Community Discussion</h3>
      {prompt && (
        <p className="mt-1 rounded-xl bg-primary/5 px-3.5 py-2.5 text-sm font-medium text-primary dark:bg-primary/20 dark:text-emerald-300">
          {prompt}
        </p>
      )}

      {devotionId && (
        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input
            id="community-comment-input"
            name="comment"
            type="text"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Share your reflection... (use @username to tag)"
            className="input"
            aria-label="Write a comment"
          />
          <button type="submit" disabled={!content.trim()} className="btn-primary shrink-0">
            <Send className="h-4 w-4" aria-hidden="true" />
            Comment
          </button>
        </form>
      )}

      <div className="mt-5 space-y-3">
        {comments.length === 0 ? (
          <p className="text-sm text-slate-500">No comments yet. Start the conversation!</p>
        ) : (
          comments.map((c) => (
            <CommentItem
              key={c.id}
              comment={c}
              devotionId={devotionId}
              onReport={(commentObj) => setReportTarget(commentObj)}
            />
          ))
        )}
      </div>

      <ReportModal
        isOpen={Boolean(reportTarget)}
        onClose={() => setReportTarget(null)}
        targetType="comment"
        targetId={reportTarget?.id}
        targetUserId={reportTarget?.user_id}
        targetUsername={reportTarget?.username}
        onBlocked={() => dispatch(fetchCommunityFeed(devotionId || undefined))}
      />
    </section>
  );
}
