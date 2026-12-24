import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api';

export const fetchCommunityFeed = createAsyncThunk(
  'community/fetchFeed',
  async (devotionId, { rejectWithValue }) => {
    try {
      const res = await api.get('/community/feed', {
        params: devotionId ? { devotionId } : {}
      });
      return res.data.comments;
    } catch (err) {
      return rejectWithValue(err.response?.data?.error || 'Failed to load discussions');
    }
  }
);

export const postComment = createAsyncThunk(
  'community/postComment',
  async ({ devotionId, content, parentId = null }, { rejectWithValue }) => {
    try {
      const res = await api.post('/community/comment', { devotionId, content, parentId });
      return res.data.comment;
    } catch (err) {
      return rejectWithValue(err.response?.data?.error || 'Failed to post comment');
    }
  }
);

export const reactToComment = createAsyncThunk(
  'community/react',
  async ({ commentId, reactionType }, { rejectWithValue }) => {
    try {
      const res = await api.post(`/community/comment/${commentId}/react`, { reactionType });
      return res.data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.error || 'Failed to update reaction');
    }
  }
);

export const fetchGroups = createAsyncThunk('community/fetchGroups', async (_, { rejectWithValue }) => {
  try {
    const res = await api.get('/community/groups');
    return res.data.groups;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to load groups');
  }
});

export const createGroup = createAsyncThunk('community/createGroup', async (payload, { rejectWithValue }) => {
  try {
    const res = await api.post('/community/group/create', payload);
    return res.data.group;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to create group');
  }
});

export const joinGroup = createAsyncThunk('community/joinGroup', async (groupId, { rejectWithValue }) => {
  try {
    await api.post(`/community/groups/${groupId}/join`);
    return groupId;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to join group');
  }
});

function updateReactionInTree(list, payload) {
  return list.map((item) => {
    if (item.id === payload.id) {
      return {
        ...item,
        likes_count: payload.likes_count,
        dislikes_count: payload.dislikes_count,
        user_reaction: payload.user_reaction
      };
    }
    if (item.replies?.length) {
      return { ...item, replies: updateReactionInTree(item.replies, payload) };
    }
    return item;
  });
}

function appendReply(list, parentId, comment) {
  return list.map((item) => {
    if (item.id === parentId) {
      return { ...item, replies: [...(item.replies || []), comment] };
    }
    if (item.replies?.length) {
      return { ...item, replies: appendReply(item.replies, parentId, comment) };
    }
    return item;
  });
}

const communitySlice = createSlice({
  name: 'community',
  initialState: {
    comments: [],
    groups: [],
    loading: false,
    error: null
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchCommunityFeed.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchCommunityFeed.fulfilled, (state, action) => {
        state.loading = false;
        state.comments = action.payload;
      })
      .addCase(fetchCommunityFeed.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(postComment.fulfilled, (state, action) => {
        const c = action.payload;
        if (c.parent_id) {
          state.comments = appendReply(state.comments, c.parent_id, c);
        } else {
          state.comments.unshift(c);
        }
      })
      .addCase(reactToComment.fulfilled, (state, action) => {
        state.comments = updateReactionInTree(state.comments, action.payload);
      })
      .addCase(fetchGroups.fulfilled, (state, action) => {
        state.groups = action.payload;
      })
      .addCase(createGroup.fulfilled, (state, action) => {
        state.groups.unshift(action.payload);
      })
      .addCase(joinGroup.fulfilled, (state, action) => {
        const g = state.groups.find((x) => x.id === action.payload);
        if (g && !g.is_member) {
          g.is_member = true;
          g.member_count += 1;
        }
      });
  }
});

export default communitySlice.reducer;
