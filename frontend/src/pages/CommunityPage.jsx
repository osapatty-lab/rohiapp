import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Users, Plus, MessageSquare, Sparkles } from 'lucide-react';
import {
  fetchCommunityFeed,
  fetchGroups,
  createGroup,
  joinGroup
} from '../store/slices/communitySlice';
import { addToast } from '../store/slices/uiSlice';
import CommentThread from '../components/community/CommentThread';
import TestimoniesSection from '../components/community/TestimoniesSection';
import GroupChat from '../components/community/GroupChat';
import GroupChallenges from '../components/community/GroupChallenges';
import GroupEvents from '../components/community/GroupEvents';
import Modal from '../components/common/Modal';

export default function CommunityPage() {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { comments, groups } = useSelector((state) => state.community);
  const [tab, setTab] = useState('groups');
  const [activeGroup, setActiveGroup] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [groupForm, setGroupForm] = useState({ name: '', description: '', category: 'Young Adults' });

  useEffect(() => {
    dispatch(fetchCommunityFeed());
    dispatch(fetchGroups());
  }, [dispatch]);

  useEffect(() => {
    if (!activeGroup && groups.length > 0) {
      setActiveGroup(groups[0]);
    }
  }, [groups, activeGroup]);

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    if (!user) return dispatch(addToast({ type: 'info', message: 'Sign in to create a group.' }));
    const res = await dispatch(createGroup(groupForm));
    if (createGroup.fulfilled.match(res)) {
      setActiveGroup(res.payload);
      setGroupForm({ name: '', description: '', category: 'Young Adults' });
      setCreateOpen(false);
      dispatch(addToast({ type: 'success', message: 'Prayer group created!' }));
    }
  };

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-extrabold text-ink dark:text-white">Community</h1>
          <p className="mt-1 text-sm text-slate-500">
            Prayer groups, live group chat, challenges, events, and discussion threads.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'groups'}
              onClick={() => setTab('groups')}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-bold whitespace-nowrap ${
                tab === 'groups' ? 'bg-primary text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Users className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
              Groups
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'testimonies'}
              onClick={() => setTab('testimonies')}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-bold whitespace-nowrap ${
                tab === 'testimonies' ? 'bg-primary text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Sparkles className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
              Testimonies
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'feed'}
              onClick={() => setTab('feed')}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-bold whitespace-nowrap ${
                tab === 'feed' ? 'bg-primary text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <MessageSquare className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
              Discussions
            </button>
          </div>
          {tab === 'groups' && (
            <button type="button" onClick={() => setCreateOpen(true)} className="btn-accent py-2 text-xs">
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              New Group
            </button>
          )}
        </div>
      </div>

      {tab === 'testimonies' ? (
        <TestimoniesSection />
      ) : tab === 'feed' ? (
        <CommentThread comments={comments} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
          {/* Groups List */}
          <aside className="space-y-3">
            {groups.map((g) => (
              <div
                key={g.id}
                onClick={() => setActiveGroup(g)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && setActiveGroup(g)}
                className={`card cursor-pointer p-4 transition ${
                  activeGroup?.id === g.id
                    ? 'border-primary ring-2 ring-primary/20'
                    : 'hover:border-primary/40'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wide text-accent">
                      {g.category}
                    </span>
                    <h2 className="text-sm font-bold text-ink dark:text-white">{g.name}</h2>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {g.member_count}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-slate-500">{g.description}</p>
                {!g.is_member && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!user) return dispatch(addToast({ type: 'info', message: 'Sign in to join groups.' }));
                      dispatch(joinGroup(g.id));
                      dispatch(addToast({ type: 'success', message: `Joined ${g.name}!` }));
                    }}
                    className="btn-primary mt-3 w-full py-1.5 text-xs"
                  >
                    Join Group
                  </button>
                )}
              </div>
            ))}
          </aside>

          {/* Selected Group Hub */}
          <div className="space-y-5">
            {activeGroup ? (
              <>
                <div className="card p-5">
                  <div className="mb-4">
                    <h2 className="text-xl font-extrabold text-ink dark:text-white">{activeGroup.name}</h2>
                    <p className="text-sm text-slate-500">{activeGroup.description}</p>
                  </div>
                  <GroupChat group={activeGroup} />
                </div>
                <div className="card p-5">
                  <GroupChallenges groupId={activeGroup.id} />
                </div>
                <div className="card p-5">
                  <GroupEvents groupId={activeGroup.id} />
                </div>
              </>
            ) : (
              <div className="card p-8 text-center text-sm text-slate-500">
                Select or create a prayer group to start connecting.
              </div>
            )}
          </div>
        </div>
      )}

      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Create Prayer Group">
        <form onSubmit={handleCreateGroup} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-bold">Group Name</label>
            <input
              type="text"
              required
              value={groupForm.name}
              onChange={(e) => setGroupForm({ ...groupForm, name: e.target.value })}
              className="input"
              placeholder="e.g., Sunday Night Crew"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Category</label>
            <select
              value={groupForm.category}
              onChange={(e) => setGroupForm({ ...groupForm, category: e.target.value })}
              className="input"
            >
              <option>Young Adults</option>
              <option>Students</option>
              <option>Prayer</option>
              <option>Worship</option>
              <option>General</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">Description</label>
            <textarea
              rows={3}
              value={groupForm.description}
              onChange={(e) => setGroupForm({ ...groupForm, description: e.target.value })}
              className="input resize-none"
              placeholder="What is this group about?"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Create Group
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
