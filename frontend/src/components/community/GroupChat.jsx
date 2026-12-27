import React, { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Send, Flag } from 'lucide-react';
import api from '../../services/api';
import { getSocket } from '../../services/socket';
import { addToast } from '../../store/slices/uiSlice';
import ReportModal from './ReportModal';

export default function GroupChat({ group }) {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [typingUser, setTypingUser] = useState('');
  const [reportTarget, setReportTarget] = useState(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    if (!group?.id || !user) return;

    api
      .get(`/community/groups/${group.id}/messages`)
      .then((res) => setMessages(res.data.messages || []))
      .catch(() => {});

    const socket = getSocket();
    if (!socket) return;

    socket.emit('join_group', group.id);

    const onNewMessage = (msg) => {
      if (Number(msg.group_id) === Number(group.id)) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      }
    };

    const onTyping = (payload) => {
      if (Number(payload.groupId) === Number(group.id) && payload.userId !== user.id) {
        setTypingUser(payload.isTyping ? payload.username : '');
      }
    };

    socket.on('new_message', onNewMessage);
    socket.on('user_typing', onTyping);

    return () => {
      socket.emit('leave_group', group.id);
      socket.off('new_message', onNewMessage);
      socket.off('user_typing', onTyping);
    };
  }, [group?.id, user]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!user) {
      dispatch(addToast({ type: 'info', message: 'Sign in to chat with your prayer group.' }));
      return;
    }
    const trimmed = text.trim();
    if (!trimmed) return;

    const socket = getSocket();
    if (socket && socket.connected) {
      socket.emit('send_message', { groupId: group.id, content: trimmed }, (ack) => {
        if (ack?.error) {
          dispatch(addToast({ type: 'error', message: ack.error }));
        }
      });
      setText('');
      socket.emit('typing', { groupId: group.id, isTyping: false });
    } else {
      try {
        const res = await api.post(`/community/groups/${group.id}/messages`, { content: trimmed });
        setMessages((prev) => [...prev, res.data.message]);
        setText('');
      } catch {
        dispatch(addToast({ type: 'error', message: 'Could not send message.' }));
      }
    }
  };

  if (!user) {
    return (
      <div className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500 dark:bg-slate-800/50">
        Sign in to view and send real-time group messages.
      </div>
    );
  }

  return (
    <div className="flex h-80 flex-col rounded-xl border border-slate-200 dark:border-slate-800">
      <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5">
        {messages.length === 0 ? (
          <p className="text-center text-xs text-slate-400">No messages yet. Say hi to the group!</p>
        ) : (
          messages.map((m) => {
            const isMine = m.user_id === user.id;
            return (
              <div key={m.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                <div className="mb-0.5 flex items-center gap-1.5 text-[10px] font-semibold text-slate-400">
                  <span>@{m.username}</span>
                  {!isMine && (
                    <button
                      type="button"
                      onClick={() => setReportTarget(m)}
                      className="text-slate-300 hover:text-rose-500"
                      aria-label={`Report message from @${m.username}`}
                      title="Report / block user"
                    >
                      <Flag className="h-2.5 w-2.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
                <div
                  className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm ${
                    isMine
                      ? 'bg-primary text-white'
                      : 'bg-slate-100 text-ink dark:bg-slate-800 dark:text-slate-100'
                  }`}
                >
                  {m.content}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {typingUser && (
        <p className="px-3.5 pb-1 text-[11px] italic text-slate-400">@{typingUser} is typing...</p>
      )}

      <form onSubmit={handleSend} className="flex gap-2 border-t border-slate-200 p-2.5 dark:border-slate-800">
        <input
          type="text"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            const socket = getSocket();
            if (socket && socket.connected) {
              socket.emit('typing', { groupId: group.id, isTyping: e.target.value.length > 0 });
            }
          }}
          placeholder="Message group..."
          className="input py-2"
        />
        <button type="submit" disabled={!text.trim()} className="btn-primary py-2" aria-label="Send message">
          <Send className="h-4 w-4" />
        </button>
      </form>

      <ReportModal
        isOpen={Boolean(reportTarget)}
        onClose={() => setReportTarget(null)}
        targetType="group_message"
        targetId={reportTarget?.id}
        targetUserId={reportTarget?.user_id}
        targetUsername={reportTarget?.username}
        onBlocked={(blockedId) =>
          setMessages((prev) => prev.filter((m) => Number(m.user_id) !== Number(blockedId)))
        }
      />
    </div>
  );
}
