export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      announcements: {
        Row: {
          active: boolean
          body: string
          created_at: string
          created_by: string | null
          display_mode: string
          expires_at: string | null
          id: string
          kind: string
          link: string | null
          media_path: string | null
          media_type: string | null
          starts_at: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          body?: string
          created_at?: string
          created_by?: string | null
          display_mode?: string
          expires_at?: string | null
          id?: string
          kind?: string
          link?: string | null
          media_path?: string | null
          media_type?: string | null
          starts_at?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          body?: string
          created_at?: string
          created_by?: string | null
          display_mode?: string
          expires_at?: string | null
          id?: string
          kind?: string
          link?: string | null
          media_path?: string | null
          media_type?: string | null
          starts_at?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      app_meta: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      bug_report_comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          report_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          report_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          report_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bug_report_comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bug_report_comments_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "bug_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      bug_reports: {
        Row: {
          admin_notes: string | null
          created_at: string
          description: string
          id: string
          kind: string
          reporter_id: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          created_at?: string
          description: string
          id?: string
          kind?: string
          reporter_id: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          admin_notes?: string | null
          created_at?: string
          description?: string
          id?: string
          kind?: string
          reporter_id?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bug_reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      channel_emojis: {
        Row: {
          channel_id: string
          created_at: string
          id: string
          image_path: string
          name: string
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          channel_id: string
          created_at?: string
          id?: string
          image_path: string
          name: string
          owner_id: string
        }
        Update: {
          channel_id?: string
          created_at?: string
          id?: string
          image_path?: string
          name?: string
          owner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "channel_emojis_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "channel_emojis_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      channel_stats_daily: {
        Row: {
          channel_id: string
          day: string
          subs_gained: number
          subs_lost: number
          updated_at: string
          views: number
          watch_s: number
        }
        ComputedFields: never
        Insert: {
          channel_id: string
          day: string
          subs_gained?: number
          subs_lost?: number
          updated_at?: string
          views?: number
          watch_s?: number
        }
        Update: {
          channel_id?: string
          day?: string
          subs_gained?: number
          subs_lost?: number
          updated_at?: string
          views?: number
          watch_s?: number
        }
        Relationships: [
          {
            foreignKeyName: "channel_stats_daily_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "channels"
            referencedColumns: ["id"]
          },
        ]
      }
      channel_strikes: {
        Row: {
          actor_id: string | null
          channel_id: string
          created_at: string
          id: string
          reason: string
          target_id: string | null
          target_kind: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          channel_id: string
          created_at?: string
          id?: string
          reason?: string
          target_id?: string | null
          target_kind?: string | null
        }
        Update: {
          actor_id?: string | null
          channel_id?: string
          created_at?: string
          id?: string
          reason?: string
          target_id?: string | null
          target_kind?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "channel_strikes_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "channel_strikes_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "channels"
            referencedColumns: ["id"]
          },
        ]
      }
      channels: {
        Row: {
          avatar_url: string | null
          banner_url: string | null
          comments_default: string
          created_at: string
          description: string
          handle: string
          handle_changed_at: string | null
          id: string
          links: NonNullable<Json>
          name: string
          owner_id: string
          subscriber_count: number
          suspended_at: string | null
          suspended_reason: string | null
          video_count: number
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          banner_url?: string | null
          comments_default?: string
          created_at?: string
          description?: string
          handle: string
          handle_changed_at?: string | null
          id?: string
          links?: NonNullable<Json>
          name?: string
          owner_id: string
          subscriber_count?: number
          suspended_at?: string | null
          suspended_reason?: string | null
          video_count?: number
        }
        Update: {
          avatar_url?: string | null
          banner_url?: string | null
          comments_default?: string
          created_at?: string
          description?: string
          handle?: string
          handle_changed_at?: string | null
          id?: string
          links?: NonNullable<Json>
          name?: string
          owner_id?: string
          subscriber_count?: number
          suspended_at?: string | null
          suspended_reason?: string | null
          video_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "channels_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_presence: {
        Row: {
          last_seen_at: string
          typing_at: string | null
          typing_chat: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          last_seen_at?: string
          typing_at?: string | null
          typing_chat?: string | null
          user_id: string
        }
        Update: {
          last_seen_at?: string
          typing_at?: string | null
          typing_chat?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_presence_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      comment_likes: {
        Row: {
          comment_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comment_likes_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "comment_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comment_likes_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comment_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      comment_requests: {
        Row: {
          at: string
          bucket: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          at?: string
          bucket: string
          user_id: string
        }
        Update: {
          at?: string
          bucket?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comment_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          hearted: boolean
          hidden_at: string | null
          id: string
          like_count: number
          parent_id: string | null
          pinned: boolean
          quarantined_until: string | null
          removed_at: string | null
          reply_count: number
          video_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          hearted?: boolean
          hidden_at?: string | null
          id?: string
          like_count?: number
          parent_id?: string | null
          pinned?: boolean
          quarantined_until?: string | null
          removed_at?: string | null
          reply_count?: number
          video_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          hearted?: boolean
          hidden_at?: string | null
          id?: string
          like_count?: number
          parent_id?: string | null
          pinned?: boolean
          quarantined_until?: string | null
          removed_at?: string | null
          reply_count?: number
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "comment_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      community_post_comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          parent_id: string | null
          post_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          parent_id?: string | null
          post_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          parent_id?: string | null
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_post_comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_post_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "community_post_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_post_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      community_post_likes: {
        Row: {
          created_at: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_post_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_post_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      community_post_votes: {
        Row: {
          created_at: string
          option_index: number
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          option_index: number
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          option_index?: number
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_post_votes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_post_votes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      community_posts: {
        Row: {
          author_id: string
          body: string
          channel_id: string
          comment_count: number
          created_at: string
          id: string
          image_path: string | null
          like_count: number
          poll_options: Json | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          channel_id: string
          comment_count?: number
          created_at?: string
          id?: string
          image_path?: string | null
          like_count?: number
          poll_options?: Json | null
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string
          channel_id?: string
          comment_count?: number
          created_at?: string
          id?: string
          image_path?: string | null
          like_count?: number
          poll_options?: Json | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_posts_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "channels"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_messages: {
        Row: {
          body: string
          created_at: string
          email: string
          handled_at: string | null
          handled_by: string | null
          id: string
          name: string
          sender_key: string | null
          topic: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          email: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          name: string
          sender_key?: string | null
          topic?: string
          user_id?: string | null
        }
        Update: {
          body?: string
          created_at?: string
          email?: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          name?: string
          sender_key?: string | null
          topic?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contact_messages_handled_by_fkey"
            columns: ["handled_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_messages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      custom_roles: {
        Row: {
          color: string
          created_at: string
          created_by: string | null
          icon_emoji: string | null
          icon_image_path: string | null
          id: string
          name: string
          permissions: string[]
          show_badge: boolean
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          created_by?: string | null
          icon_emoji?: string | null
          icon_image_path?: string | null
          id?: string
          name: string
          permissions?: string[]
          show_badge?: boolean
          sort_order?: number
        }
        Update: {
          color?: string
          created_at?: string
          created_by?: string | null
          icon_emoji?: string | null
          icon_image_path?: string | null
          id?: string
          name?: string
          permissions?: string[]
          show_badge?: boolean
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "custom_roles_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      direct_messages: {
        Row: {
          body: string
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          id: string
          media_path: string | null
          media_type: string | null
          reactions: NonNullable<Json>
          read_at: string | null
          recipient_id: string
          reply_to: string | null
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          id?: string
          media_path?: string | null
          media_type?: string | null
          reactions?: NonNullable<Json>
          read_at?: string | null
          recipient_id: string
          reply_to?: string | null
          sender_id: string
        }
        Update: {
          body?: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          id?: string
          media_path?: string | null
          media_type?: string | null
          reactions?: NonNullable<Json>
          read_at?: string | null
          recipient_id?: string
          reply_to?: string | null
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "direct_messages_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "direct_messages_reply_to_fkey"
            columns: ["reply_to"]
            isOneToOne: false
            referencedRelation: "direct_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "direct_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      dm_reports: {
        Row: {
          context_messages: NonNullable<Json>
          created_at: string
          id: string
          message_id: string | null
          reason: string
          reported_user_id: string
          reporter_id: string
          resolution: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          context_messages?: NonNullable<Json>
          created_at?: string
          id?: string
          message_id?: string | null
          reason: string
          reported_user_id: string
          reporter_id: string
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
        }
        Update: {
          context_messages?: NonNullable<Json>
          created_at?: string
          id?: string
          message_id?: string | null
          reason?: string
          reported_user_id?: string
          reporter_id?: string
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "dm_reports_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "direct_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_reports_reported_user_id_fkey"
            columns: ["reported_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_reports_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      encode_jobs: {
        Row: {
          attempts: number
          created_at: string
          error: string | null
          finished_at: string | null
          id: string
          progress: number
          started_at: string | null
          status: string
          video_id: string
          worker: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          progress?: number
          started_at?: string | null
          status?: string
          video_id: string
          worker?: string | null
        }
        Update: {
          attempts?: number
          created_at?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          progress?: number
          started_at?: string | null
          status?: string
          video_id?: string
          worker?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "encode_jobs_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: true
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      engagement_requests: {
        Row: {
          at: string
          bucket: string
          key: string
        }
        ComputedFields: never
        Insert: {
          at?: string
          bucket: string
          key: string
        }
        Update: {
          at?: string
          bucket?: string
          key?: string
        }
        Relationships: []
      }
      feature_flags: {
        Row: {
          description: string
          key: string
          label: string
          mode: string
          updated_at: string
          users: string[]
        }
        ComputedFields: never
        Insert: {
          description?: string
          key: string
          label?: string
          mode?: string
          updated_at?: string
          users?: string[]
        }
        Update: {
          description?: string
          key?: string
          label?: string
          mode?: string
          updated_at?: string
          users?: string[]
        }
        Relationships: []
      }
      group_chat_members: {
        Row: {
          group_id: string
          joined_at: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          group_id: string
          joined_at?: string
          role?: string
          user_id: string
        }
        Update: {
          group_id?: string
          joined_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_chat_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "group_chats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_chat_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      group_chat_messages: {
        Row: {
          body: string
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          group_id: string
          id: string
          media_path: string | null
          media_type: string | null
          reactions: NonNullable<Json>
          reply_to: string | null
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          group_id: string
          id?: string
          media_path?: string | null
          media_type?: string | null
          reactions?: NonNullable<Json>
          reply_to?: string | null
          sender_id: string
        }
        Update: {
          body?: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          group_id?: string
          id?: string
          media_path?: string | null
          media_type?: string | null
          reactions?: NonNullable<Json>
          reply_to?: string | null
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_chat_messages_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "group_chats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_chat_messages_reply_to_fkey"
            columns: ["reply_to"]
            isOneToOne: false
            referencedRelation: "group_chat_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_chat_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      group_chats: {
        Row: {
          avatar_path: string | null
          created_at: string
          description: string
          id: string
          is_public: boolean
          kind: string
          name: string
          owner_id: string | null
          theme_color: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_path?: string | null
          created_at?: string
          description?: string
          id?: string
          is_public?: boolean
          kind?: string
          name: string
          owner_id?: string | null
          theme_color?: string
          updated_at?: string
        }
        Update: {
          avatar_path?: string | null
          created_at?: string
          description?: string
          id?: string
          is_public?: boolean
          kind?: string
          name?: string
          owner_id?: string | null
          theme_color?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_chats_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      group_invites: {
        Row: {
          code: string
          created_at: string
          group_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          group_id: string
        }
        Update: {
          code?: string
          created_at?: string
          group_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_invites_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: true
            referencedRelation: "group_chats"
            referencedColumns: ["id"]
          },
        ]
      }
      live_chat_messages: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          stream_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          stream_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          stream_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_chat_messages_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_chat_messages_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "live_streams"
            referencedColumns: ["id"]
          },
        ]
      }
      live_signals: {
        Row: {
          created_at: string
          id: number
          payload: NonNullable<Json>
          recipient_id: string
          sender_id: string
          stream_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          payload: NonNullable<Json>
          recipient_id: string
          sender_id: string
          stream_id: string
        }
        Update: {
          created_at?: string
          id?: never
          payload?: NonNullable<Json>
          recipient_id?: string
          sender_id?: string
          stream_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_signals_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_signals_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_signals_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "live_streams"
            referencedColumns: ["id"]
          },
        ]
      }
      live_streams: {
        Row: {
          channel_id: string
          description: string
          ended_at: string | null
          external_ref: string | null
          heartbeat_at: string | null
          id: string
          owner_id: string
          provider: string
          started_at: string
          status: string
          title: string
          youtube_id: string
        }
        ComputedFields: never
        Insert: {
          channel_id: string
          description?: string
          ended_at?: string | null
          external_ref?: string | null
          heartbeat_at?: string | null
          id?: string
          owner_id: string
          provider?: string
          started_at?: string
          status?: string
          title: string
          youtube_id?: string
        }
        Update: {
          channel_id?: string
          description?: string
          ended_at?: string | null
          external_ref?: string | null
          heartbeat_at?: string | null
          id?: string
          owner_id?: string
          provider?: string
          started_at?: string
          status?: string
          title?: string
          youtube_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_streams_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_streams_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      mod_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          id: string
          reason: string
          target_id: string | null
          target_kind: string
          target_label: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          id?: string
          reason?: string
          target_id?: string | null
          target_kind: string
          target_label?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          id?: string
          reason?: string
          target_id?: string | null
          target_kind?: string
          target_label?: string
        }
        Relationships: [
          {
            foreignKeyName: "mod_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      moderation_requests: {
        Row: {
          at: string
          bucket: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          at?: string
          bucket: string
          user_id: string
        }
        Update: {
          at?: string
          bucket?: string
          user_id?: string
        }
        Relationships: []
      }
      moderation_words: {
        Row: {
          added_by: string | null
          created_at: string
          word: string
        }
        ComputedFields: never
        Insert: {
          added_by?: string | null
          created_at?: string
          word: string
        }
        Update: {
          added_by?: string | null
          created_at?: string
          word?: string
        }
        Relationships: [
          {
            foreignKeyName: "moderation_words_added_by_fkey"
            columns: ["added_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          actor_id: string | null
          bug_report_id: string | null
          comment_id: string | null
          created_at: string
          id: string
          link: string | null
          message: string
          read: boolean
          read_at: string | null
          type: string
          user_id: string
          video_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          bug_report_id?: string | null
          comment_id?: string | null
          created_at?: string
          id?: string
          link?: string | null
          message: string
          read?: boolean
          read_at?: string | null
          type: string
          user_id: string
          video_id?: string | null
        }
        Update: {
          actor_id?: string | null
          bug_report_id?: string | null
          comment_id?: string | null
          created_at?: string
          id?: string
          link?: string | null
          message?: string
          read?: boolean
          read_at?: string | null
          type?: string
          user_id?: string
          video_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notifications_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_bug_report_id_fkey"
            columns: ["bug_report_id"]
            isOneToOne: false
            referencedRelation: "bug_reports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "comment_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      playlist_videos: {
        Row: {
          added_at: string
          playlist_id: string
          position: number
          video_id: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          playlist_id: string
          position?: number
          video_id: string
        }
        Update: {
          added_at?: string
          playlist_id?: string
          position?: number
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "playlist_videos_playlist_id_fkey"
            columns: ["playlist_id"]
            isOneToOne: false
            referencedRelation: "playlists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "playlist_videos_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      playlists: {
        Row: {
          created_at: string
          description: string
          id: string
          owner_id: string
          title: string
          updated_at: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          id?: string
          owner_id: string
          title: string
          updated_at?: string
          visibility?: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          owner_id?: string
          title?: string
          updated_at?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "playlists_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_hidden_badges: {
        Row: {
          badge_key: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          badge_key: string
          created_at?: string
          user_id: string
        }
        Update: {
          badge_key?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_hidden_badges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          ban_reason: string | null
          banned_at: string | null
          bio: string
          birthdate: string | null
          created_at: string
          display_name: string
          email_placeholder: boolean
          history_paused: boolean
          id: string
          name_color: string | null
          name_color2: string | null
          name_effect: string
          onboarded: boolean
          role: string
          username: string
          yapin_id: string | null
          yapin_username: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          ban_reason?: string | null
          banned_at?: string | null
          bio?: string
          birthdate?: string | null
          created_at?: string
          display_name?: string
          email_placeholder?: boolean
          history_paused?: boolean
          id: string
          name_color?: string | null
          name_color2?: string | null
          name_effect?: string
          onboarded?: boolean
          role?: string
          username: string
          yapin_id?: string | null
          yapin_username?: string | null
        }
        Update: {
          avatar_url?: string | null
          ban_reason?: string | null
          banned_at?: string | null
          bio?: string
          birthdate?: string | null
          created_at?: string
          display_name?: string
          email_placeholder?: boolean
          history_paused?: boolean
          id?: string
          name_color?: string | null
          name_color2?: string | null
          name_effect?: string
          onboarded?: boolean
          role?: string
          username?: string
          yapin_id?: string | null
          yapin_username?: string | null
        }
        Relationships: []
      }
      removed_comment_bodies: {
        Row: {
          body: string
          comment_id: string
          saved_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          comment_id: string
          saved_at?: string
        }
        Update: {
          body?: string
          comment_id?: string
          saved_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "removed_comment_bodies_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: true
            referencedRelation: "comment_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "removed_comment_bodies_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: true
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          created_at: string
          details: string
          id: string
          kind: string
          reason: string
          reporter_id: string
          resolution: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: string
          target_id: string
          target_kind: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string
          id?: string
          kind?: string
          reason: string
          reporter_id: string
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          target_id: string
          target_kind: string
        }
        Update: {
          created_at?: string
          details?: string
          id?: string
          kind?: string
          reason?: string
          reporter_id?: string
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          target_id?: string
          target_kind?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      search_requests: {
        Row: {
          at: string
          bucket: string
          key: string
        }
        ComputedFields: never
        Insert: {
          at?: string
          bucket: string
          key: string
        }
        Update: {
          at?: string
          bucket?: string
          key?: string
        }
        Relationships: []
      }
      short_watches: {
        Row: {
          user_id: string
          video_id: string
          watched_at: string
        }
        ComputedFields: never
        Insert: {
          user_id: string
          video_id: string
          watched_at?: string
        }
        Update: {
          user_id?: string
          video_id?: string
          watched_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "short_watches_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "short_watches_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      shorts_requests: {
        Row: {
          at: string
          bucket: string
          key: string
        }
        ComputedFields: never
        Insert: {
          at?: string
          bucket: string
          key: string
        }
        Update: {
          at?: string
          bucket?: string
          key?: string
        }
        Relationships: []
      }
      slop_plus_gifts: {
        Row: {
          created_at: string
          days: number
          duration_key: string
          id: string
          is_free_grant: boolean
          price_cents: number
          recipient_id: string
          sender_id: string | null
          silent: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          days: number
          duration_key: string
          id?: string
          is_free_grant?: boolean
          price_cents?: number
          recipient_id: string
          sender_id?: string | null
          silent?: boolean
        }
        Update: {
          created_at?: string
          days?: number
          duration_key?: string
          id?: string
          is_free_grant?: boolean
          price_cents?: number
          recipient_id?: string
          sender_id?: string | null
          silent?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "slop_plus_gifts_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slop_plus_gifts_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      slop_plus_plans: {
        Row: {
          days: number
          label: string
          price_cents: number
          tier: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          days: number
          label: string
          price_cents: number
          tier: string
          updated_at?: string
        }
        Update: {
          days?: number
          label?: string
          price_cents?: number
          tier?: string
          updated_at?: string
        }
        Relationships: []
      }
      slop_plus_subscriptions: {
        Row: {
          consecutive_since: string
          expires_at: string
          gifted_by: string | null
          is_free_grant: boolean
          started_at: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          consecutive_since?: string
          expires_at: string
          gifted_by?: string | null
          is_free_grant?: boolean
          started_at?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          consecutive_since?: string
          expires_at?: string
          gifted_by?: string | null
          is_free_grant?: boolean
          started_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "slop_plus_subscriptions_gifted_by_fkey"
            columns: ["gifted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slop_plus_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_application_config: {
        Row: {
          description: string
          enabled: boolean
          google_form_url: string | null
          id: number
          mode: string
          questions: NonNullable<Json>
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          description?: string
          enabled?: boolean
          google_form_url?: string | null
          id?: number
          mode?: string
          questions?: NonNullable<Json>
          title?: string
          updated_at?: string
        }
        Update: {
          description?: string
          enabled?: boolean
          google_form_url?: string | null
          id?: number
          mode?: string
          questions?: NonNullable<Json>
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      staff_applications: {
        Row: {
          answers: NonNullable<Json>
          applicant_id: string
          created_at: string
          id: string
          reviewed_at: string | null
          reviewer_id: string | null
          reviewer_notes: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          applicant_id: string
          created_at?: string
          id?: string
          reviewed_at?: string | null
          reviewer_id?: string | null
          reviewer_notes?: string | null
          status?: string
        }
        Update: {
          answers?: NonNullable<Json>
          applicant_id?: string
          created_at?: string
          id?: string
          reviewed_at?: string | null
          reviewer_id?: string | null
          reviewer_notes?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_applications_applicant_id_fkey"
            columns: ["applicant_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_applications_reviewer_id_fkey"
            columns: ["reviewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      storage_cleanup: {
        Row: {
          attempts: number
          deleted_objects: number | null
          error: string | null
          finished_at: string | null
          id: string
          prefix: string
          queued_at: string
          started_at: string | null
          status: string
          video_id: string
          worker: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          deleted_objects?: number | null
          error?: string | null
          finished_at?: string | null
          id?: string
          prefix: string
          queued_at?: string
          started_at?: string | null
          status?: string
          video_id: string
          worker?: string | null
        }
        Update: {
          attempts?: number
          deleted_objects?: number | null
          error?: string | null
          finished_at?: string | null
          id?: string
          prefix?: string
          queued_at?: string
          started_at?: string | null
          status?: string
          video_id?: string
          worker?: string | null
        }
        Relationships: []
      }
      studio_requests: {
        Row: {
          at: string
          bucket: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          at?: string
          bucket: string
          user_id: string
        }
        Update: {
          at?: string
          bucket?: string
          user_id?: string
        }
        Relationships: []
      }
      subscription_changes: {
        Row: {
          at: string
          subscriber_id: string
        }
        ComputedFields: never
        Insert: {
          at?: string
          subscriber_id: string
        }
        Update: {
          at?: string
          subscriber_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_changes_subscriber_id_fkey"
            columns: ["subscriber_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          channel_id: string
          created_at: string
          notify: boolean
          subscriber_id: string
        }
        ComputedFields: never
        Insert: {
          channel_id: string
          created_at?: string
          notify?: boolean
          subscriber_id: string
        }
        Update: {
          channel_id?: string
          created_at?: string
          notify?: boolean
          subscriber_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_subscriber_id_fkey"
            columns: ["subscriber_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      support_ticket_messages: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          is_staff_reply: boolean
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          is_staff_reply?: boolean
          ticket_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          is_staff_reply?: boolean
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_ticket_messages_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_ticket_messages_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          created_at: string
          id: string
          status: string
          subject: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          status?: string
          subject: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          status?: string
          subject?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_tickets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      system_message_reads: {
        Row: {
          read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          read_at?: string
          user_id: string
        }
        Update: {
          read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "system_message_reads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      system_messages: {
        Row: {
          body: string
          created_at: string
          created_by: string | null
          id: string
          title: string
          version: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          created_by?: string | null
          id?: string
          title: string
          version?: string | null
        }
        Update: {
          body?: string
          created_at?: string
          created_by?: string | null
          id?: string
          title?: string
          version?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "system_messages_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_access_signals: {
        Row: {
          device_hash: string
          first_seen_at: string
          ip_hash: string
          last_seen_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          device_hash: string
          first_seen_at?: string
          ip_hash: string
          last_seen_at?: string
          user_id: string
        }
        Update: {
          device_hash?: string
          first_seen_at?: string
          ip_hash?: string
          last_seen_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_access_signals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_custom_roles: {
        Row: {
          assigned_by: string | null
          created_at: string
          role_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_by?: string | null
          created_at?: string
          role_id: string
          user_id: string
        }
        Update: {
          assigned_by?: string | null
          created_at?: string
          role_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_custom_roles_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_custom_roles_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "custom_roles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_custom_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_timeouts: {
        Row: {
          actor_id: string | null
          created_at: string
          expires_at: string
          id: string
          reason: string
          revoked_at: string | null
          tier: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          expires_at: string
          id?: string
          reason?: string
          revoked_at?: string | null
          tier: number
          user_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          reason?: string
          revoked_at?: string | null
          tier?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_timeouts_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_timeouts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      video_collaborators: {
        Row: {
          channel_id: string
          created_at: string
          invited_by: string
          responded_at: string | null
          status: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          channel_id: string
          created_at?: string
          invited_by: string
          responded_at?: string | null
          status?: string
          video_id: string
        }
        Update: {
          channel_id?: string
          created_at?: string
          invited_by?: string
          responded_at?: string | null
          status?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_collaborators_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_collaborators_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_collaborators_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      video_dislike_counts: {
        Row: {
          dislike_count: number
          video_id: string
        }
        ComputedFields: never
        Insert: {
          dislike_count?: number
          video_id: string
        }
        Update: {
          dislike_count?: number
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_dislike_counts_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: true
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      video_rating_totals: {
        Row: {
          ratings: number
          stars_sum: number
          updated_at: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          ratings?: number
          stars_sum?: number
          updated_at?: string
          video_id: string
        }
        Update: {
          ratings?: number
          stars_sum?: number
          updated_at?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_rating_totals_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: true
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      video_ratings: {
        Row: {
          created_at: string
          stars: number
          updated_at: string
          user_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          stars: number
          updated_at?: string
          user_id: string
          video_id: string
        }
        Update: {
          created_at?: string
          stars?: number
          updated_at?: string
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_ratings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_ratings_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      video_reactions: {
        Row: {
          created_at: string
          kind: string
          user_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          kind: string
          user_id: string
          video_id: string
        }
        Update: {
          created_at?: string
          kind?: string
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_reactions_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      video_retention_daily: {
        Row: {
          buckets: number[]
          day: string
          updated_at: string
          video_id: string
          viewers: number
        }
        ComputedFields: never
        Insert: {
          buckets?: number[]
          day: string
          updated_at?: string
          video_id: string
          viewers?: number
        }
        Update: {
          buckets?: number[]
          day?: string
          updated_at?: string
          video_id?: string
          viewers?: number
        }
        Relationships: [
          {
            foreignKeyName: "video_retention_daily_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      video_shares: {
        Row: {
          created_at: string
          shared_by: string
          user_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          shared_by: string
          user_id: string
          video_id: string
        }
        Update: {
          created_at?: string
          shared_by?: string
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_shares_shared_by_fkey"
            columns: ["shared_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_shares_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_shares_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      video_source_daily: {
        Row: {
          day: string
          source: string
          updated_at: string
          video_id: string
          views: number
          watch_s: number
        }
        ComputedFields: never
        Insert: {
          day: string
          source: string
          updated_at?: string
          video_id: string
          views?: number
          watch_s?: number
        }
        Update: {
          day?: string
          source?: string
          updated_at?: string
          video_id?: string
          views?: number
          watch_s?: number
        }
        Relationships: [
          {
            foreignKeyName: "video_source_daily_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      video_stats_daily: {
        Row: {
          day: string
          dislikes: number
          likes: number
          updated_at: string
          video_id: string
          views: number
          watch_s: number
        }
        ComputedFields: never
        Insert: {
          day: string
          dislikes?: number
          likes?: number
          updated_at?: string
          video_id: string
          views?: number
          watch_s?: number
        }
        Update: {
          day?: string
          dislikes?: number
          likes?: number
          updated_at?: string
          video_id?: string
          views?: number
          watch_s?: number
        }
        Relationships: [
          {
            foreignKeyName: "video_stats_daily_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      videos: {
        Row: {
          channel_id: string
          comment_count: number
          comments_mode: string | null
          created_at: string
          deleted_at: string | null
          description: string
          duration_s: number | null
          error: string | null
          height: number | null
          held_visibility: string | null
          hls_key: string | null
          id: string
          is_short: boolean
          like_count: number
          owner_id: string
          preview_sprite_key: string | null
          published_at: string | null
          removed_at: string | null
          removed_reason: string | null
          removed_visibility: string | null
          renditions: Json | null
          search_doc: unknown
          short_choice: boolean | null
          source_bytes: number | null
          source_key: string | null
          source_mime: string | null
          status: string
          tags: string[]
          thumbnail_name: string | null
          thumbnail_url: string | null
          title: string
          trash_visibility: string | null
          updated_at: string
          views: number
          visibility: string
          width: number | null
          video_watchable: boolean | null
        }
        ComputedFields: "video_watchable"
        Insert: {
          channel_id: string
          comment_count?: number
          comments_mode?: string | null
          created_at?: string
          deleted_at?: string | null
          description?: string
          duration_s?: number | null
          error?: string | null
          height?: number | null
          held_visibility?: string | null
          hls_key?: string | null
          id?: string
          is_short?: boolean
          like_count?: number
          owner_id: string
          preview_sprite_key?: string | null
          published_at?: string | null
          removed_at?: string | null
          removed_reason?: string | null
          removed_visibility?: string | null
          renditions?: Json | null
          search_doc?: never
          short_choice?: boolean | null
          source_bytes?: number | null
          source_key?: string | null
          source_mime?: string | null
          status?: string
          tags?: string[]
          thumbnail_name?: string | null
          thumbnail_url?: string | null
          title: string
          trash_visibility?: string | null
          updated_at?: string
          views?: number
          visibility?: string
          width?: number | null
        }
        Update: {
          channel_id?: string
          comment_count?: number
          comments_mode?: string | null
          created_at?: string
          deleted_at?: string | null
          description?: string
          duration_s?: number | null
          error?: string | null
          height?: number | null
          held_visibility?: string | null
          hls_key?: string | null
          id?: string
          is_short?: boolean
          like_count?: number
          owner_id?: string
          preview_sprite_key?: string | null
          published_at?: string | null
          removed_at?: string | null
          removed_reason?: string | null
          removed_visibility?: string | null
          renditions?: Json | null
          search_doc?: never
          short_choice?: boolean | null
          source_bytes?: number | null
          source_key?: string | null
          source_mime?: string | null
          status?: string
          tags?: string[]
          thumbnail_name?: string | null
          thumbnail_url?: string | null
          title?: string
          trash_visibility?: string | null
          updated_at?: string
          views?: number
          visibility?: string
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "videos_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "videos_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      view_events: {
        Row: {
          counted: boolean
          counted_at: string | null
          day: string
          first_at: string
          last_at: string
          reached: number
          source: string | null
          video_id: string
          viewer_key: string
          watched_s: number
        }
        ComputedFields: never
        Insert: {
          counted?: boolean
          counted_at?: string | null
          day: string
          first_at?: string
          last_at?: string
          reached?: number
          source?: string | null
          video_id: string
          viewer_key: string
          watched_s?: number
        }
        Update: {
          counted?: boolean
          counted_at?: string | null
          day?: string
          first_at?: string
          last_at?: string
          reached?: number
          source?: string | null
          video_id?: string
          viewer_key?: string
          watched_s?: number
        }
        Relationships: [
          {
            foreignKeyName: "view_events_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      watch_history: {
        Row: {
          duration_s: number | null
          last_at: string
          position_s: number
          user_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          duration_s?: number | null
          last_at?: string
          position_s?: number
          user_id: string
          video_id: string
        }
        Update: {
          duration_s?: number | null
          last_at?: string
          position_s?: number
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "watch_history_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "watch_history_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      watch_later: {
        Row: {
          added_at: string
          user_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          user_id: string
          video_id: string
        }
        Update: {
          added_at?: string
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "watch_later_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "watch_later_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      yapin_posts: {
        Row: {
          attempts: number
          channel_id: string
          error: string | null
          finished_at: string | null
          id: string
          queued_at: string
          started_at: string | null
          status: string
          video_id: string
          webhook_id: string | null
          worker: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          channel_id: string
          error?: string | null
          finished_at?: string | null
          id?: string
          queued_at?: string
          started_at?: string | null
          status?: string
          video_id: string
          webhook_id?: string | null
          worker?: string | null
        }
        Update: {
          attempts?: number
          channel_id?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          queued_at?: string
          started_at?: string | null
          status?: string
          video_id?: string
          webhook_id?: string | null
          worker?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "yapin_posts_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "yapin_posts_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "yapin_posts_webhook_id_fkey"
            columns: ["webhook_id"]
            isOneToOne: false
            referencedRelation: "yapin_webhooks"
            referencedColumns: ["id"]
          },
        ]
      }
      yapin_requests: {
        Row: {
          at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          at?: string
          user_id: string
        }
        Update: {
          at?: string
          user_id?: string
        }
        Relationships: []
      }
      yapin_webhooks: {
        Row: {
          channel_id: string
          created_at: string
          id: string
          owner_id: string
          updated_at: string
          url: string
          url_hint: string
        }
        ComputedFields: never
        Insert: {
          channel_id: string
          created_at?: string
          id?: string
          owner_id: string
          updated_at?: string
          url: string
          url_hint?: string
        }
        Update: {
          channel_id?: string
          created_at?: string
          id?: string
          owner_id?: string
          updated_at?: string
          url?: string
          url_hint?: string
        }
        Relationships: [
          {
            foreignKeyName: "yapin_webhooks_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: true
            referencedRelation: "channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "yapin_webhooks_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      comment_cards: {
        Row: {
          author_avatar_url: string | null
          author_handle: string | null
          author_name: string | null
          body: string | null
          by_owner: boolean | null
          created_at: string | null
          deleted: boolean | null
          edited_at: string | null
          hearted: boolean | null
          hidden: boolean | null
          id: string | null
          like_count: number | null
          liked: boolean | null
          mine: boolean | null
          parent_id: string | null
          pinned: boolean | null
          removed: boolean | null
          reply_count: number | null
          video_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "comment_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      abandon_upload: {
        Args: { reason?: string; video_id: string }
        Returns: string
      }
      active_timeout_tier: { Args: { _user_id: string }; Returns: number }
      admin_alt_accounts: {
        Args: Record<PropertyKey, never>
        Returns: {
          account_count: number
          accounts: Json
          last_seen_at: string
          signal_hash: string
          signal_type: string
        }[]
      }
      admin_broadcast: {
        Args: { p_body: string; p_title: string }
        Returns: string
      }
      admin_clear_timeout: { Args: { p_user_id: string }; Returns: undefined }
      admin_contact_mark: {
        Args: { handled?: boolean; id: string }
        Returns: undefined
      }
      admin_contact_messages: {
        Args: { include_handled?: boolean; lim?: number }
        Returns: {
          body: string
          created_at: string
          email: string
          handled_at: string
          id: string
          name: string
          sender_handle: string
          topic: string
        }[]
      }
      admin_delete_broadcast: { Args: { p_id: string }; Returns: undefined }
      admin_log: {
        Args: { before?: string; lim?: number }
        Returns: {
          action: string
          actor_name: string
          created_at: string
          id: string
          reason: string
          target_id: string
          target_kind: string
          target_label: string
        }[]
      }
      admin_private_videos: {
        Args: { p_query?: string }
        Returns: {
          channel_handle: string
          created_at: string
          description: string
          id: string
          owner_username: string
          status: string
          thumbnail_url: string
          title: string
          visibility: string
        }[]
      }
      admin_removed_comments: {
        Args: Record<PropertyKey, never>
        Returns: {
          author_username: string
          body: string
          deleted_at: string
          id: string
          quarantined_until: string
          removed_at: string
          video_id: string
          video_title: string
        }[]
      }
      admin_rename_user: {
        Args: { new_username: string; target: string }
        Returns: string
      }
      admin_reports: {
        Args: { lim?: number }
        Returns: {
          channel_handle: string
          channel_id: string
          channel_name: string
          channel_strikes: number
          channel_suspended: boolean
          created_at: string
          details: string
          id: string
          kind: string
          owner_admin: boolean
          owner_banned: boolean
          reason: string
          reporter_name: string
          target_gone: boolean
          target_id: string
          target_kind: string
          target_label: string
          target_removed: boolean
          video_id: string
        }[]
      }
      admin_reset_user_identity: {
        Args: {
          p_display_name: string
          p_reason?: string
          p_user_id: string
          p_username: string
        }
        Returns: undefined
      }
      admin_resolve_dm_report: {
        Args: { p_report_id: string; p_resolution?: string; p_status: string }
        Returns: undefined
      }
      admin_restore_comment: {
        Args: { p_comment_id: string }
        Returns: undefined
      }
      admin_search_videos: {
        Args: { lim?: number; q?: string }
        Returns: {
          channel_handle: string
          channel_name: string
          created_at: string
          deleted_at: string
          id: string
          is_short: boolean
          owner_username: string
          removed_at: string
          status: string
          title: string
          views: number
          visibility: string
        }[]
      }
      admin_set_ban: {
        Args: { banned: boolean; reason?: string; target: string }
        Returns: undefined
      }
      admin_set_featured: { Args: { p_video: string }; Returns: undefined }
      admin_set_role: {
        Args: {
          enabled: boolean
          role: Database["public"]["Enums"]["app_role"]
          target: string
        }
        Returns: undefined
      }
      admin_set_timeout: {
        Args: {
          p_minutes: number
          p_reason?: string
          p_tier: number
          p_user_id: string
        }
        Returns: string
      }
      admin_set_word: {
        Args: { on?: boolean; word: string }
        Returns: undefined
      }
      admin_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_suspended: {
        Args: Record<PropertyKey, never>
        Returns: {
          banned: boolean
          channel_id: string
          handle: string
          name: string
          reason: string
          strikes: number
          suspended_at: string
        }[]
      }
      admin_update_video_metadata: {
        Args: {
          p_description: string
          p_reason?: string
          p_title: string
          p_video_id: string
        }
        Returns: undefined
      }
      admin_users: {
        Args: { lim?: number; off?: number; q?: string }
        Returns: {
          avatar_url: string
          ban_reason: string
          banned_at: string
          channel_handle: string
          channel_id: string
          created_at: string
          display_name: string
          email: string
          id: string
          is_owner: boolean
          last_sign_in_at: string
          roles: string[]
          subscriber_count: number
          total: number
          username: string
          video_count: number
        }[]
      }
      admin_words: {
        Args: Record<PropertyKey, never>
        Returns: {
          added_by: string
          created_at: string
          word: string
        }[]
      }
      age_on: { Args: { birthdate: string; today?: string }; Returns: number }
      appeal_removal: {
        Args: { details?: string; video_id: string }
        Returns: string
      }
      auto_remove_nsfw: {
        Args: { reason: string; video_id: string }
        Returns: boolean
      }
      can_access_group: {
        Args: { _group_id: string; _user_id: string }
        Returns: boolean
      }
      can_manage_group: {
        Args: { _group_id: string; _user_id: string }
        Returns: boolean
      }
      channel_active_strikes: { Args: { channel_id: string }; Returns: number }
      channel_handle_available: { Args: { handle: string }; Returns: boolean }
      channel_handle_is_valid: { Args: { handle: string }; Returns: boolean }
      channel_handle_problem: { Args: { handle: string }; Returns: string }
      channel_links_are_valid: { Args: { links: Json }; Returns: boolean }
      claim_cleanup: {
        Args: { lim?: number; worker: string }
        Returns: {
          attempt: number
          id: string
          prefix: string
        }[]
      }
      claim_encode_job: {
        Args: { worker: string }
        Returns: {
          attempt: number
          job_id: string
          owner_id: string
          source_bytes: number
          source_key: string
          source_mime: string
          video_id: string
        }[]
      }
      claim_yapin_posts: {
        Args: { lim?: number; worker: string }
        Returns: {
          attempts: number
          channel_handle: string
          channel_name: string
          description: string
          hls_key: string
          id: string
          thumbnail_url: string
          title: string
          url: string
          video_id: string
        }[]
      }
      cleanup_done: {
        Args: { cleanup_id: string; deleted?: number }
        Returns: undefined
      }
      cleanup_failed: {
        Args: { cleanup_id: string; error: string }
        Returns: undefined
      }
      cleanup_read_notifications: {
        Args: Record<PropertyKey, never>
        Returns: {
          deleted_notifications: number
          purged_comments: number
        }[]
      }
      clear_history: { Args: Record<PropertyKey, never>; Returns: number }
      collab_invite: {
        Args: { _handle: string; _video: string }
        Returns: undefined
      }
      collab_remove: {
        Args: { _channel: string; _video: string }
        Returns: undefined
      }
      collab_respond: {
        Args: { _accept: boolean; _video: string }
        Returns: undefined
      }
      comment_clean_body: { Args: { body: string }; Returns: string }
      comment_for_owner: {
        Args: { comment_id: string; me: string }
        Returns: {
          author_id: string
          body: string
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          hearted: boolean
          hidden_at: string | null
          id: string
          like_count: number
          parent_id: string | null
          pinned: boolean
          quarantined_until: string | null
          removed_at: string | null
          reply_count: number
          video_id: string
        }
        SetofOptions: {
          from: "*"
          to: "comments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      comment_throttle: {
        Args: { bucket: string; who: string }
        Returns: undefined
      }
      comments_flag_on: { Args: { uid: string }; Returns: boolean }
      comments_info: {
        Args: { video_id: string }
        Returns: {
          comment_count: number
          is_owner: boolean
          mode: string
        }[]
      }
      comments_since: {
        Args: { cursor: Json; lim?: number; video_id: string }
        Returns: {
          author_avatar_url: string | null
          author_handle: string | null
          author_name: string | null
          body: string | null
          by_owner: boolean | null
          created_at: string | null
          deleted: boolean | null
          edited_at: string | null
          hearted: boolean | null
          hidden: boolean | null
          id: string | null
          like_count: number | null
          liked: boolean | null
          mine: boolean | null
          parent_id: string | null
          pinned: boolean | null
          removed: boolean | null
          reply_count: number | null
          video_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "comment_cards"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      comments_video_visible: {
        Args: { uid: string; video_id: string }
        Returns: boolean
      }
      comments_writer: { Args: Record<PropertyKey, never>; Returns: string }
      community_poll_totals: {
        Args: { p_post_ids: string[] }
        Returns: {
          option_index: number
          post_id: string
          vote_count: number
        }[]
      }
      complete_signup: {
        Args: { birthdate: string; username: string }
        Returns: undefined
      }
      contact_per_day: { Args: Record<PropertyKey, never>; Returns: number }
      contact_send: {
        Args: { body: string; email: string; name: string; topic: string }
        Returns: string
      }
      create_upload: {
        Args: { bytes: number; mime: string; title: string }
        Returns: {
          source_key: string
          video_id: string
        }[]
      }
      creator_hide_comment: {
        Args: { comment_id: string; hidden: boolean }
        Returns: undefined
      }
      custom_badges: {
        Args: Record<PropertyKey, never>
        Returns: {
          badge_color: string
          badge_name: string
          channel_handle: string
          icon_emoji: string
          icon_image_path: string
          sort_order: number
          username: string
        }[]
      }
      delete_account: { Args: Record<PropertyKey, never>; Returns: undefined }
      delete_comment: { Args: { comment_id: string }; Returns: boolean }
      direct_publish: {
        Args: {
          duration_s: number
          height: number
          video_id: string
          width: number
        }
        Returns: string
      }
      dm_can_receive: { Args: { _user: string }; Returns: boolean }
      dm_conversations: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          display_name: string
          last_at: string
          last_body: string
          last_from_me: boolean
          other_id: string
          unread: number
          username: string
        }[]
      }
      dm_delete: {
        Args: { _id: string }
        Returns: {
          body: string
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          id: string
          media_path: string | null
          media_type: string | null
          reactions: NonNullable<Json>
          read_at: string | null
          recipient_id: string
          reply_to: string | null
          sender_id: string
        }
        SetofOptions: {
          from: "*"
          to: "direct_messages"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      dm_edit: {
        Args: { _body: string; _id: string }
        Returns: {
          body: string
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          id: string
          media_path: string | null
          media_type: string | null
          reactions: NonNullable<Json>
          read_at: string | null
          recipient_id: string
          reply_to: string | null
          sender_id: string
        }
        SetofOptions: {
          from: "*"
          to: "direct_messages"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      dm_mark_read: { Args: { other: string }; Returns: number }
      dm_react: {
        Args: { _emoji: string; _id: string }
        Returns: {
          body: string
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          id: string
          media_path: string | null
          media_type: string | null
          reactions: NonNullable<Json>
          read_at: string | null
          recipient_id: string
          reply_to: string | null
          sender_id: string
        }
        SetofOptions: {
          from: "*"
          to: "direct_messages"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      dm_unread_count: { Args: Record<PropertyKey, never>; Returns: number }
      edit_comment: {
        Args: { body: string; comment_id: string }
        Returns: {
          author_avatar_url: string | null
          author_handle: string | null
          author_name: string | null
          body: string | null
          by_owner: boolean | null
          created_at: string | null
          deleted: boolean | null
          edited_at: string | null
          hearted: boolean | null
          hidden: boolean | null
          id: string | null
          like_count: number | null
          liked: boolean | null
          mine: boolean | null
          parent_id: string | null
          pinned: boolean | null
          removed: boolean | null
          reply_count: number | null
          video_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "comment_cards"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      encode_done: {
        Args: {
          duration_s: number
          height: number
          hls_key: string
          job_id: string
          preview_sprite_key: string
          renditions: Json
          thumbnail_url: string
          width: number
        }
        Returns: string
      }
      encode_failed: {
        Args: { error: string; job_id: string; retry?: boolean }
        Returns: string
      }
      encode_give_up_attempt: {
        Args: {
          job: Omit<
            Database["public"]["Tables"]["encode_jobs"]["Row"],
            Database["public"]["Tables"]["encode_jobs"]["ComputedFields"]
          >
          reason: string
          retry: boolean
        }
        Returns: string
      }
      encode_max_attempts: { Args: Record<PropertyKey, never>; Returns: number }
      encode_progress: {
        Args: { job_id: string; pct: number }
        Returns: boolean
      }
      encode_stale_after: { Args: Record<PropertyKey, never>; Returns: string }
      engagement_flag_on: { Args: { uid: string }; Returns: boolean }
      engagement_limit_per_minute: { Args: { bucket: string }; Returns: number }
      engagement_throttle: {
        Args: { bucket: string; who: string }
        Returns: undefined
      }
      engagement_viewer_key: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      feature_flag_snapshot: {
        Args: Record<PropertyKey, never>
        Returns: {
          description: string
          key: string
          label: string
          mode: string
          updated_at: string
          users: string[]
        }[]
      }
      feed_videos: {
        Args: {
          cursor?: string
          cursor_id?: string
          exclude_shorts?: boolean
          for_channel?: string
          kind?: string
          lim?: number
        }
        Returns: {
          channel_avatar_url: string
          channel_handle: string
          channel_id: string
          channel_name: string
          duration_s: number
          hls_key: string
          id: string
          is_short: boolean
          preview_sprite_key: string
          published_at: string
          score: number
          thumbnail_url: string
          title: string
          views: number
        }[]
      }
      finish_upload: { Args: { video_id: string }; Returns: string }
      generate_channel_handle: { Args: { seed: string }; Returns: string }
      generate_username: { Args: { seed: string }; Returns: string }
      get_short: {
        Args: { video_id: string }
        Returns: {
          channel_avatar_url: string
          channel_handle: string
          channel_id: string
          channel_name: string
          comment_count: number
          comments_mode: string
          duration_s: number
          height: number
          hls_key: string
          id: string
          is_short: boolean
          like_count: number
          my_reaction: string
          published_at: string
          thumbnail_url: string
          title: string
          views: number
          width: number
        }[]
      }
      group_add_me: { Args: { p_group: string }; Returns: string }
      group_browse: {
        Args: { p_q?: string }
        Returns: {
          avatar_path: string
          description: string
          id: string
          joined: boolean
          members: number
          name: string
          theme_color: string
        }[]
      }
      group_create: {
        Args: { p_description?: string; p_name: string; p_public?: boolean }
        Returns: string
      }
      group_invite_code: {
        Args: { p_group: string; p_reset?: boolean }
        Returns: string
      }
      group_invite_preview: {
        Args: { p_code: string }
        Returns: {
          avatar_path: string
          description: string
          id: string
          joined: boolean
          members: number
          name: string
          theme_color: string
        }[]
      }
      group_join: { Args: { p_code: string }; Returns: string }
      group_join_public: { Args: { p_group: string }; Returns: string }
      group_media_group: { Args: { _name: string }; Returns: string }
      group_message_edit: {
        Args: { _body: string; _id: string }
        Returns: {
          body: string
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          group_id: string
          id: string
          media_path: string | null
          media_type: string | null
          reactions: NonNullable<Json>
          reply_to: string | null
          sender_id: string
        }
        SetofOptions: {
          from: "*"
          to: "group_chat_messages"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      group_message_react: {
        Args: { _emoji: string; _id: string }
        Returns: {
          body: string
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          group_id: string
          id: string
          media_path: string | null
          media_type: string | null
          reactions: NonNullable<Json>
          reply_to: string | null
          sender_id: string
        }
        SetofOptions: {
          from: "*"
          to: "group_chat_messages"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      group_new_code: { Args: Record<PropertyKey, never>; Returns: string }
      has_pending_application: { Args: { _user: string }; Returns: boolean }
      has_permission: { Args: { perm: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      hashtag_videos: {
        Args: { _tag: string; lim?: number }
        Returns: {
          channel_avatar_url: string
          channel_handle: string
          channel_id: string
          channel_name: string
          created_at: string
          duration_s: number
          has_thumb: boolean
          hls_key: string
          id: string
          is_short: boolean
          preview_sprite_key: string
          published_at: string
          thumbnail_url: string
          title: string
          views: number
        }[]
      }
      heart_comment: {
        Args: { comment_id: string; on?: boolean }
        Returns: boolean
      }
      history_paused: { Args: Record<PropertyKey, never>; Returns: boolean }
      home_scores: {
        Args: Record<PropertyKey, never>
        Returns: {
          score: number
          video_id: string
        }[]
      }
      home_videos: {
        Args: { exclude_shorts?: boolean; lim?: number }
        Returns: {
          channel_avatar_url: string
          channel_handle: string
          channel_id: string
          channel_name: string
          created_at: string
          duration_s: number
          has_thumb: boolean
          hls_key: string
          id: string
          is_short: boolean
          preview_sprite_key: string
          published_at: string
          thumbnail_url: string
          title: string
          views: number
        }[]
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_shared_with_me: { Args: { _video_id: string }; Returns: boolean }
      is_slop_plus: { Args: { _user_id: string }; Returns: boolean }
      is_staff: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_staff_user: { Args: { _user_id: string }; Returns: boolean }
      launch_flag_on: { Args: { uid: string }; Returns: boolean }
      like_comment: {
        Args: { comment_id: string; on?: boolean }
        Returns: {
          like_count: number
          liked: boolean
        }[]
      }
      link_yapin: {
        Args: { user_id: string; yapin_id: string; yapin_username?: string }
        Returns: undefined
      }
      list_comments: {
        Args: { cursor?: Json; lim?: number; sort?: string; video_id: string }
        Returns: {
          author_avatar_url: string | null
          author_handle: string | null
          author_name: string | null
          body: string | null
          by_owner: boolean | null
          created_at: string | null
          deleted: boolean | null
          edited_at: string | null
          hearted: boolean | null
          hidden: boolean | null
          id: string | null
          like_count: number | null
          liked: boolean | null
          mine: boolean | null
          parent_id: string | null
          pinned: boolean | null
          removed: boolean | null
          reply_count: number | null
          video_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "comment_cards"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      list_replies: {
        Args: { cursor?: Json; lim?: number; parent_id: string }
        Returns: {
          author_avatar_url: string | null
          author_handle: string | null
          author_name: string | null
          body: string | null
          by_owner: boolean | null
          created_at: string | null
          deleted: boolean | null
          edited_at: string | null
          hearted: boolean | null
          hidden: boolean | null
          id: string | null
          like_count: number | null
          liked: boolean | null
          mine: boolean | null
          parent_id: string | null
          pinned: boolean | null
          removed: boolean | null
          reply_count: number | null
          video_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "comment_cards"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      list_shorts: {
        Args: { cursor?: Json; lim?: number }
        Returns: {
          as_of: string
          channel_avatar_url: string
          channel_handle: string
          channel_id: string
          channel_name: string
          comment_count: number
          comments_mode: string
          duration_s: number
          height: number
          hls_key: string
          id: string
          like_count: number
          my_reaction: string
          published_at: string
          score: number
          thumbnail_url: string
          tier: number
          title: string
          views: number
          width: number
        }[]
      }
      list_yapin_posts: {
        Args: { lim?: number }
        Returns: {
          attempts: number
          connected: boolean
          error: string
          finished_at: string
          id: string
          queued_at: string
          status: string
          title: string
          url_hint: string
          video_id: string
        }[]
      }
      live_now: {
        Args: Record<PropertyKey, never>
        Returns: {
          channel_avatar: string
          channel_handle: string
          channel_id: string
          channel_name: string
          external_ref: string
          id: string
          owner_id: string
          provider: string
          started_at: string
          title: string
          youtube_id: string
        }[]
      }
      mark_notifications_read: { Args: { ids?: string[] }; Returns: undefined }
      mod_action: {
        Args: {
          action: string
          kind?: string
          reason?: string
          target_id: string
          target_kind: string
        }
        Returns: Json
      }
      mod_suspend_channel: {
        Args: { ch: string; why: string }
        Returns: boolean
      }
      mod_unsuspend_channel: { Args: { ch: string }; Returns: boolean }
      mod_write_log: {
        Args: {
          action: string
          actor: string
          label: string
          reason: string
          target_id: string
          target_kind: string
        }
        Returns: undefined
      }
      moderation_admin: { Args: Record<PropertyKey, never>; Returns: string }
      moderation_block_for: { Args: { uid: string }; Returns: string }
      moderation_blocked_word: { Args: { body: string }; Returns: string }
      moderation_caller: { Args: Record<PropertyKey, never>; Returns: string }
      moderation_flag_on: { Args: { uid: string }; Returns: boolean }
      moderation_link_count: { Args: { body: string }; Returns: number }
      moderation_link_limit: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      moderation_pre_request: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      moderation_reports_per_day: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      moderation_staff: { Args: { perm: string }; Returns: string }
      moderation_status: { Args: Record<PropertyKey, never>; Returns: Json }
      moderation_strike_days: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      moderation_strike_limit: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      moderation_throttle: {
        Args: { bucket: string; who: string }
        Returns: undefined
      }
      moderation_word_is_valid: { Args: { word: string }; Returns: boolean }
      my_badges: {
        Args: Record<PropertyKey, never>
        Returns: {
          badge_color: string
          badge_key: string
          badge_name: string
          hidden: boolean
          icon_emoji: string
        }[]
      }
      my_collabs: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          from_handle: string
          from_name: string
          status: string
          title: string
          video_id: string
          visibility: string
        }[]
      }
      my_history: {
        Args: { cursor?: string; cursor_id?: string; lim?: number }
        Returns: {
          channel_avatar_url: string
          channel_handle: string
          channel_id: string
          channel_name: string
          description: string
          duration_s: number
          hls_key: string
          id: string
          position_s: number
          preview_sprite_key: string
          progress: number
          published_at: string
          thumbnail_url: string
          title: string
          views: number
          watched_at: string
        }[]
      }
      my_notifications: {
        Args: { lim?: number }
        Returns: {
          actor_avatar_url: string
          actor_name: string
          bug_report_id: string
          comment_id: string
          created_at: string
          id: string
          link: string
          message: string
          read: boolean
          type: string
          video_id: string
        }[]
      }
      my_permissions: { Args: Record<PropertyKey, never>; Returns: string[] }
      my_progress: {
        Args: { video_ids: string[] }
        Returns: {
          duration_s: number
          position_s: number
          video_id: string
        }[]
      }
      my_ratings: {
        Args: { lim?: number }
        Returns: {
          channel_avatar_url: string
          channel_handle: string
          channel_id: string
          channel_name: string
          duration_s: number
          hls_key: string
          id: string
          is_short: boolean
          preview_sprite_key: string
          published_at: string
          rated_at: string
          stars: number
          thumbnail_url: string
          title: string
          views: number
        }[]
      }
      my_subscribed_channels: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          channel_id: string
          description: string
          handle: string
          latest_upload_at: string
          name: string
          notify: boolean
          subscribed_at: string
          subscriber_count: number
          video_count: number
        }[]
      }
      my_subscriptions: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          channel_id: string
          handle: string
          latest_upload_at: string
          name: string
          notify: boolean
          subscribed_at: string
          unseen: number
        }[]
      }
      my_timeout: {
        Args: Record<PropertyKey, never>
        Returns: {
          expires_at: string
          reason: string
          tier: number
        }[]
      }
      name_styles: {
        Args: Record<PropertyKey, never>
        Returns: {
          channel_handle: string
          color: string
          color2: string
          effect: string
          username: string
        }[]
      }
      owner_email: { Args: Record<PropertyKey, never>; Returns: string }
      pin_comment: {
        Args: { comment_id: string; on?: boolean }
        Returns: boolean
      }
      playlist_cards: {
        Args: { pid: string }
        Returns: {
          channel_avatar_url: string
          channel_handle: string
          channel_id: string
          channel_name: string
          duration_s: number
          hls_key: string
          id: string
          is_short: boolean
          item_position: number
          preview_sprite_key: string
          published_at: string
          thumbnail_url: string
          title: string
          views: number
        }[]
      }
      playlist_summaries: {
        Args: { for_owner?: string; only_public?: boolean }
        Returns: {
          description: string
          first_hls_key: string
          first_thumbnail_url: string
          first_video_id: string
          id: string
          owner_id: string
          title: string
          updated_at: string
          video_count: number
          visibility: string
        }[]
      }
      post_comment: {
        Args: { body: string; parent_id?: string; video_id: string }
        Returns: {
          author_avatar_url: string | null
          author_handle: string | null
          author_name: string | null
          body: string | null
          by_owner: boolean | null
          created_at: string | null
          deleted: boolean | null
          edited_at: string | null
          hearted: boolean | null
          hidden: boolean | null
          id: string | null
          like_count: number | null
          liked: boolean | null
          mine: boolean | null
          parent_id: string | null
          pinned: boolean | null
          removed: boolean | null
          reply_count: number | null
          video_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "comment_cards"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      presence_online: { Args: { p_users: string[] }; Returns: string[] }
      presence_sync: {
        Args: { p_chat?: string; p_typing?: boolean }
        Returns: Json
      }
      processing_flag_on: { Args: { uid: string }; Returns: boolean }
      purge_trash: { Args: { lim?: number }; Returns: number }
      rate_video: {
        Args: { stars: number; video_id: string }
        Returns: {
          average: number
          my_stars: number
          ratings: number
        }[]
      }
      react: {
        Args: { kind: string; video_id: string }
        Returns: {
          dislike_count: number
          like_count: number
          reaction: string
        }[]
      }
      realtime_views: { Args: { video_id?: string }; Returns: Json }
      record_access_signal: {
        Args: { p_device_hash: string; p_ip_hash: string; p_user_id: string }
        Returns: undefined
      }
      related_videos: {
        Args: { lim?: number; video_id: string }
        Returns: {
          channel_avatar_url: string
          channel_handle: string
          channel_id: string
          channel_name: string
          duration_s: number
          hls_key: string
          id: string
          preview_sprite_key: string
          published_at: string
          thumbnail_url: string
          title: string
          views: number
        }[]
      }
      remove_from_history: { Args: { video_id: string }; Returns: boolean }
      report_dm_message: {
        Args: { p_message_id: string; p_reason: string }
        Returns: string
      }
      report_target: {
        Args: {
          details?: string
          reason: string
          target_id: string
          target_kind: string
        }
        Returns: string
      }
      rollup_video_stats: { Args: { days?: number }; Returns: number }
      search_channels: {
        Args: { lim?: number; q: string }
        Returns: {
          avatar_url: string
          description: string
          handle: string
          id: string
          name: string
          score: number
          subscriber_count: number
          video_count: number
        }[]
      }
      search_limit_per_minute: { Args: { bucket: string }; Returns: number }
      search_normalize: { Args: { q: string }; Returns: string }
      search_suggest: {
        Args: { lim?: number; q: string }
        Returns: {
          suggestion: string
        }[]
      }
      search_throttle: { Args: { bucket: string }; Returns: undefined }
      search_tsquery: { Args: { q: string }; Returns: unknown }
      search_videos: {
        Args: {
          cursor_id?: string
          cursor_rank?: number
          filters?: Json
          lim?: number
          q: string
        }
        Returns: {
          channel_avatar_url: string
          channel_handle: string
          channel_id: string
          channel_name: string
          description: string
          duration_s: number
          hls_key: string
          id: string
          preview_sprite_key: string
          published_at: string
          score: number
          sort_key: number
          thumbnail_url: string
          title: string
          views: number
        }[]
      }
      set_channel_comments_default: { Args: { mode: string }; Returns: string }
      set_channel_handle: { Args: { new_handle: string }; Returns: string }
      set_comments_mode: {
        Args: { mode: string; video_id: string }
        Returns: string
      }
      set_feature_flag: {
        Args: { p_key: string; p_mode: string }
        Returns: Json
      }
      set_history_paused: { Args: { on: boolean }; Returns: boolean }
      set_name_style: {
        Args: { p_color: string; p_color2: string; p_effect: string }
        Returns: undefined
      }
      set_notify: {
        Args: { channel_id: string; on: boolean }
        Returns: {
          notify: boolean
          subscribed: boolean
          subscriber_count: number
        }[]
      }
      set_short_choice: {
        Args: { on: boolean; video_id: string }
        Returns: boolean
      }
      set_video_thumbnail: {
        Args: { name: string; url?: string; video_id: string }
        Returns: undefined
      }
      set_yapin_webhook: { Args: { url: string }; Returns: string }
      share_video: {
        Args: { person: string; target_video: string }
        Returns: {
          shared_avatar_url: string
          shared_display_name: string
          shared_user_id: string
          shared_username: string
        }[]
      }
      shared_with_me: {
        Args: { lim?: number }
        Returns: {
          channel_avatar_url: string
          channel_handle: string
          channel_id: string
          channel_name: string
          duration_s: number
          hls_key: string
          id: string
          is_short: boolean
          preview_sprite_key: string
          published_at: string
          score: number
          thumbnail_url: string
          title: string
          views: number
        }[]
      }
      shorts_flag_on: { Args: { uid: string }; Returns: boolean }
      shorts_score: {
        Args: {
          as_of: string
          comments: number
          likes: number
          published_at: string
          views: number
        }
        Returns: number
      }
      shorts_throttle: { Args: { bucket: string }; Returns: undefined }
      sitemap_channels: {
        Args: { page?: number; per?: number }
        Returns: {
          created_at: string
          handle: string
          name: string
        }[]
      }
      sitemap_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          channels: number
          videos: number
        }[]
      }
      sitemap_videos: {
        Args: { page?: number; per?: number }
        Returns: {
          channel_handle: string
          description: string
          duration_s: number
          hls_key: string
          id: string
          is_short: boolean
          published_at: string
          thumbnail_url: string
          title: string
          updated_at: string
        }[]
      }
      slop_plus_grant: {
        Args: {
          p_duration_key: string
          p_recipient_id: string
          p_silent?: boolean
        }
        Returns: string
      }
      slop_plus_status: {
        Args: { p_user_id?: string }
        Returns: {
          active: boolean
          consecutive_since: string
          expires_at: string
          tenure_badge: string
          upload_limit_bytes: number
        }[]
      }
      slop_plus_tenure_label: { Args: { p_since: string }; Returns: string }
      slop_plus_update_price: {
        Args: { p_price_cents: number; p_tier: string }
        Returns: undefined
      }
      staff_badges: {
        Args: Record<PropertyKey, never>
        Returns: {
          badge: string
          channel_handle: string
          user_id: string
          username: string
        }[]
      }
      staff_recent_comments: {
        Args: { lim?: number; only_reported?: boolean }
        Returns: {
          author_handle: string
          author_id: string
          author_name: string
          body: string
          created_at: string
          id: string
          open_reports: number
          removed: boolean
          video_id: string
          video_title: string
        }[]
      }
      staff_remove_comment: {
        Args: { comment_id: string; reason?: string }
        Returns: undefined
      }
      stats_caller: { Args: Record<PropertyKey, never>; Returns: string }
      stats_flag_on: { Args: { uid: string }; Returns: boolean }
      stats_range_from: { Args: { range: string }; Returns: string }
      stats_reached: {
        Args: { duration: number; from_s: number; mask: number; to_s: number }
        Returns: number
      }
      stats_source_is_valid: { Args: { source: string }; Returns: boolean }
      studio_analytics: { Args: { range?: string }; Returns: Json }
      studio_bulk: {
        Args: { action: string; video_ids: string[]; visibility?: string }
        Returns: number
      }
      studio_caller: { Args: Record<PropertyKey, never>; Returns: string }
      studio_comments: {
        Args: { lim?: number }
        Returns: {
          author_avatar_url: string
          author_handle: string
          author_name: string
          body: string
          by_owner: boolean
          channel_default: string
          created_at: string
          edited_at: string
          hearted: boolean
          id: string
          like_count: number
          parent_id: string
          pinned: boolean
          reply_count: number
          video_id: string
          video_title: string
        }[]
      }
      studio_comments_all: {
        Args: { lim?: number }
        Returns: {
          author_avatar_url: string
          author_handle: string
          author_name: string
          body: string
          by_owner: boolean
          channel_default: string
          created_at: string
          edited_at: string
          hearted: boolean
          hidden: boolean
          id: string
          like_count: number
          parent_id: string
          pinned: boolean
          reply_count: number
          video_id: string
          video_title: string
        }[]
      }
      studio_flag_on: { Args: { uid: string }; Returns: boolean }
      studio_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      studio_throttle: {
        Args: { bucket: string; who: string }
        Returns: undefined
      }
      studio_trash_days: { Args: Record<PropertyKey, never>; Returns: number }
      studio_videos: {
        Args: { trash?: boolean }
        Returns: {
          appeal: string
          comment_count: number
          comments_mode: string
          created_at: string
          deleted_at: string
          description: string
          duration_s: number
          hls_key: string
          id: string
          is_short: boolean
          like_count: number
          published_at: string
          purge_at: string
          removed_at: string
          removed_reason: string
          short_choice: boolean
          status: string
          tags: string[]
          thumbnail_name: string
          thumbnail_url: string
          title: string
          trash_visibility: string
          views: number
          visibility: string
        }[]
      }
      subscribe: {
        Args: { channel_id: string }
        Returns: {
          notify: boolean
          subscribed: boolean
          subscriber_count: number
        }[]
      }
      subscription_change_guard: {
        Args: { counts: boolean; need_flag: boolean; target: string }
        Returns: string
      }
      subscription_changes_per_hour: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      subscriptions_feed: {
        Args: {
          cursor?: string
          cursor_id?: string
          lim?: number
          only_notify?: boolean
        }
        Returns: {
          channel_avatar_url: string
          channel_handle: string
          channel_id: string
          channel_name: string
          duration_s: number
          hls_key: string
          id: string
          preview_sprite_key: string
          published_at: string
          thumbnail_url: string
          title: string
          views: number
        }[]
      }
      subscriptions_flag_on: { Args: { uid: string }; Returns: boolean }
      system_mark_read: { Args: Record<PropertyKey, never>; Returns: undefined }
      system_publish_changelog: {
        Args: { p_body: string; p_title: string; p_version: string }
        Returns: boolean
      }
      system_unread_count: { Args: Record<PropertyKey, never>; Returns: number }
      top_rated_videos: {
        Args: { lim?: number }
        Returns: {
          average: number
          channel_avatar_url: string
          channel_handle: string
          channel_id: string
          channel_name: string
          duration_s: number
          hls_key: string
          id: string
          is_short: boolean
          preview_sprite_key: string
          published_at: string
          ratings: number
          thumbnail_url: string
          title: string
          views: number
        }[]
      }
      trending_hashtags: {
        Args: { lim?: number }
        Returns: {
          tag: string
          videos: number
          views: number
        }[]
      }
      unlink_yapin: { Args: Record<PropertyKey, never>; Returns: undefined }
      unshare_video: {
        Args: { person_id: string; target_video: string }
        Returns: undefined
      }
      unsubscribe: {
        Args: { channel_id: string }
        Returns: {
          notify: boolean
          subscribed: boolean
          subscriber_count: number
        }[]
      }
      update_upload_details: {
        Args: {
          description: string
          title: string
          video_id: string
          visibility: string
        }
        Returns: undefined
      }
      update_video: {
        Args: {
          description: string
          tags?: string[]
          title: string
          video_id: string
          visibility: string
        }
        Returns: undefined
      }
      upload_flag_on: { Args: { uid: string }; Returns: boolean }
      username_available: { Args: { name: string }; Returns: boolean }
      username_is_valid: { Args: { name: string }; Returns: boolean }
      video_analytics: {
        Args: { range?: string; video_id: string }
        Returns: Json
      }
      video_collabs: {
        Args: { _video: string }
        Returns: {
          avatar_url: string
          channel_id: string
          handle: string
          name: string
          status: string
        }[]
      }
      video_comments_mode: { Args: { video_id: string }; Returns: string }
      video_emojis: {
        Args: { target_video: string }
        Returns: {
          image_path: string
          name: string
        }[]
      }
      video_engagement: {
        Args: { video_id: string }
        Returns: {
          dislike_count: number
          duration_s: number
          like_count: number
          my_reaction: string
          position_s: number
        }[]
      }
      video_extension_for: { Args: { mime: string }; Returns: string }
      video_hashtag_list: {
        Args: { _description: string; _tags: string[]; _title: string }
        Returns: string[]
      }
      video_is_short: {
        Args: {
          choice: boolean
          duration: number
          height: number
          width: number
        }
        Returns: boolean
      }
      video_rating: {
        Args: { video_id: string }
        Returns: {
          average: number
          my_stars: number
          ratings: number
        }[]
      }
      video_shared_with: {
        Args: { target_video: string }
        Returns: {
          shared_at: string
          shared_avatar_url: string
          shared_display_name: string
          shared_user_id: string
          shared_username: string
        }[]
      }
      video_tags_are_valid: { Args: { tags: string[] }; Returns: boolean }
      video_thumbnail_name_is_valid: {
        Args: { name: string }
        Returns: boolean
      }
      video_watchable: {
        Args: {
          v: Omit<
            Database["public"]["Tables"]["videos"]["Row"],
            Database["public"]["Tables"]["videos"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      view_threshold_s:
        | { Args: { duration: number }; Returns: number }
        | { Args: { duration: number; is_short: boolean }; Returns: number }
      watch_later_cards: {
        Args: Record<PropertyKey, never>
        Returns: {
          added_at: string
          channel_avatar_url: string
          channel_handle: string
          channel_id: string
          channel_name: string
          duration_s: number
          hls_key: string
          id: string
          is_short: boolean
          preview_sprite_key: string
          published_at: string
          thumbnail_url: string
          title: string
          views: number
        }[]
      }
      watch_ping: {
        Args: {
          played_s: number
          position_s: number
          source?: string
          video_id: string
        }
        Returns: {
          counted: boolean
          views: number
          watched_s: number
        }[]
      }
      watch_video: {
        Args: { video_id: string }
        Returns: {
          channel_avatar_url: string
          channel_handle: string
          channel_id: string
          channel_name: string
          channel_subscriber_count: number
          created_at: string
          description: string
          duration_s: number
          height: number
          hls_key: string
          id: string
          is_owner: boolean
          preview_sprite_key: string
          published_at: string
          renditions: Json
          status: string
          thumbnail_url: string
          title: string
          views: number
          visibility: string
          width: number
        }[]
      }
      yapin_caller: { Args: Record<PropertyKey, never>; Returns: string }
      yapin_find_user: {
        Args: { yapin_id: string }
        Returns: {
          email: string
          user_id: string
        }[]
      }
      yapin_flag_on: { Args: { uid: string }; Returns: boolean }
      yapin_is_placeholder_email: { Args: { email: string }; Returns: boolean }
      yapin_mark_placeholder: { Args: { user_id: string }; Returns: undefined }
      yapin_per_minute: { Args: Record<PropertyKey, never>; Returns: number }
      yapin_post_result: {
        Args: { error?: string; ok: boolean; post_id: string; tries: number }
        Returns: undefined
      }
      yapin_status: {
        Args: Record<PropertyKey, never>
        Returns: {
          linked: boolean
          needs_email: boolean
          yapin_username: string
        }[]
      }
      yapin_webhook_is_valid: { Args: { url: string }; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "moderator", "user"],
    },
  },
} as const
