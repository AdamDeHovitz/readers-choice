export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      apple_tokens: {
        Row: {
          client_id: string;
          refresh_token: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          client_id: string;
          refresh_token: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          client_id?: string;
          refresh_token?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "apple_tokens_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      book_clubs: {
        Row: {
          created_at: string | null;
          created_by: string | null;
          description: string | null;
          id: string;
          is_demo: boolean;
          join_policy: Database["public"]["Enums"]["club_join_policy"];
          name: string;
          notify_meetings: boolean;
          notify_nominations: boolean;
          notify_voting: boolean;
          updated_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          created_by?: string | null;
          description?: string | null;
          id?: string;
          is_demo?: boolean;
          join_policy?: Database["public"]["Enums"]["club_join_policy"];
          name: string;
          notify_meetings?: boolean;
          notify_nominations?: boolean;
          notify_voting?: boolean;
          updated_at?: string | null;
        };
        Update: {
          created_at?: string | null;
          created_by?: string | null;
          description?: string | null;
          id?: string;
          is_demo?: boolean;
          join_policy?: Database["public"]["Enums"]["club_join_policy"];
          name?: string;
          notify_meetings?: boolean;
          notify_nominations?: boolean;
          notify_voting?: boolean;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "book_clubs_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      book_options: {
        Row: {
          added_by: string | null;
          book_id: string | null;
          created_at: string | null;
          description_override: string | null;
          id: string;
          meeting_id: string | null;
          nomination_note: string | null;
          page_count_override: number | null;
        };
        ComputedFields: never;
        Insert: {
          added_by?: string | null;
          book_id?: string | null;
          created_at?: string | null;
          description_override?: string | null;
          id?: string;
          meeting_id?: string | null;
          nomination_note?: string | null;
          page_count_override?: number | null;
        };
        Update: {
          added_by?: string | null;
          book_id?: string | null;
          created_at?: string | null;
          description_override?: string | null;
          id?: string;
          meeting_id?: string | null;
          nomination_note?: string | null;
          page_count_override?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "book_options_added_by_fkey";
            columns: ["added_by"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "book_options_book_id_fkey";
            columns: ["book_id"];
            isOneToOne: false;
            referencedRelation: "books";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "book_options_meeting_id_fkey";
            columns: ["meeting_id"];
            isOneToOne: false;
            referencedRelation: "meetings";
            referencedColumns: ["id"];
          },
        ];
      };
      books: {
        Row: {
          author: string;
          cover_url: string | null;
          created_at: string | null;
          description: string | null;
          external_id: string | null;
          external_source: string | null;
          google_books_id: string | null;
          id: string;
          isbn: string | null;
          page_count: number | null;
          published_year: number | null;
          title: string;
          updated_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          author: string;
          cover_url?: string | null;
          created_at?: string | null;
          description?: string | null;
          external_id?: string | null;
          external_source?: string | null;
          google_books_id?: string | null;
          id?: string;
          isbn?: string | null;
          page_count?: number | null;
          published_year?: number | null;
          title: string;
          updated_at?: string | null;
        };
        Update: {
          author?: string;
          cover_url?: string | null;
          created_at?: string | null;
          description?: string | null;
          external_id?: string | null;
          external_source?: string | null;
          google_books_id?: string | null;
          id?: string;
          isbn?: string | null;
          page_count?: number | null;
          published_year?: number | null;
          title?: string;
          updated_at?: string | null;
        };
        Relationships: [];
      };
      calendar_feed_tokens: {
        Row: {
          book_club_id: string;
          created_at: string;
          token: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          book_club_id: string;
          created_at?: string;
          token: string;
          user_id: string;
        };
        Update: {
          book_club_id?: string;
          created_at?: string;
          token?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "calendar_feed_tokens_book_club_id_fkey";
            columns: ["book_club_id"];
            isOneToOne: false;
            referencedRelation: "book_clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "calendar_feed_tokens_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      email_tokens: {
        Row: {
          created_at: string;
          expires_at: string;
          purpose: string;
          token_hash: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          expires_at: string;
          purpose: string;
          token_hash: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          expires_at?: string;
          purpose?: string;
          token_hash?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "email_tokens_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      invite_links: {
        Row: {
          book_club_id: string;
          code: string;
          created_at: string | null;
          created_by: string | null;
          expires_at: string | null;
          id: string;
          is_active: boolean | null;
        };
        ComputedFields: never;
        Insert: {
          book_club_id: string;
          code: string;
          created_at?: string | null;
          created_by?: string | null;
          expires_at?: string | null;
          id?: string;
          is_active?: boolean | null;
        };
        Update: {
          book_club_id?: string;
          code?: string;
          created_at?: string | null;
          created_by?: string | null;
          expires_at?: string | null;
          id?: string;
          is_active?: boolean | null;
        };
        Relationships: [
          {
            foreignKeyName: "invite_links_book_club_id_fkey";
            columns: ["book_club_id"];
            isOneToOne: false;
            referencedRelation: "book_clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invite_links_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      join_requests: {
        Row: {
          book_club_id: string;
          created_at: string;
          decided_at: string | null;
          decided_by: string | null;
          id: string;
          message: string | null;
          status: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          book_club_id: string;
          created_at?: string;
          decided_at?: string | null;
          decided_by?: string | null;
          id?: string;
          message?: string | null;
          status?: string;
          user_id: string;
        };
        Update: {
          book_club_id?: string;
          created_at?: string;
          decided_at?: string | null;
          decided_by?: string | null;
          id?: string;
          message?: string | null;
          status?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "join_requests_book_club_id_fkey";
            columns: ["book_club_id"];
            isOneToOne: false;
            referencedRelation: "book_clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "join_requests_decided_by_fkey";
            columns: ["decided_by"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "join_requests_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      meeting_ranked_votes: {
        Row: {
          book_option_id: string;
          created_at: string | null;
          id: string;
          meeting_id: string;
          rank: number;
          updated_at: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          book_option_id: string;
          created_at?: string | null;
          id?: string;
          meeting_id: string;
          rank: number;
          updated_at?: string | null;
          user_id: string;
        };
        Update: {
          book_option_id?: string;
          created_at?: string | null;
          id?: string;
          meeting_id?: string;
          rank?: number;
          updated_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "meeting_ranked_votes_book_option_id_fkey";
            columns: ["book_option_id"];
            isOneToOne: false;
            referencedRelation: "book_options";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "meeting_ranked_votes_book_option_id_fkey";
            columns: ["book_option_id"];
            isOneToOne: false;
            referencedRelation: "view_vote_counts";
            referencedColumns: ["book_option_id"];
          },
          {
            foreignKeyName: "meeting_ranked_votes_meeting_id_fkey";
            columns: ["meeting_id"];
            isOneToOne: false;
            referencedRelation: "meetings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "meeting_ranked_votes_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      meeting_voting_preferences: {
        Row: {
          created_at: string | null;
          id: string;
          meeting_id: string;
          updated_at: string | null;
          user_id: string;
          voting_method: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          id?: string;
          meeting_id: string;
          updated_at?: string | null;
          user_id: string;
          voting_method?: string;
        };
        Update: {
          created_at?: string | null;
          id?: string;
          meeting_id?: string;
          updated_at?: string | null;
          user_id?: string;
          voting_method?: string;
        };
        Relationships: [
          {
            foreignKeyName: "meeting_voting_preferences_meeting_id_fkey";
            columns: ["meeting_id"];
            isOneToOne: false;
            referencedRelation: "meetings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "meeting_voting_preferences_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      meetings: {
        Row: {
          book_club_id: string | null;
          created_at: string | null;
          details: string | null;
          finalized_at: string | null;
          finalized_by: string | null;
          id: string;
          is_finalized: boolean | null;
          meeting_date: string;
          nomination_deadline: string | null;
          selected_book_id: string | null;
          tally_rules: number;
          theme_id: string | null;
          updated_at: string | null;
          voting_deadline: string | null;
        };
        ComputedFields: never;
        Insert: {
          book_club_id?: string | null;
          created_at?: string | null;
          details?: string | null;
          finalized_at?: string | null;
          finalized_by?: string | null;
          id?: string;
          is_finalized?: boolean | null;
          meeting_date: string;
          nomination_deadline?: string | null;
          selected_book_id?: string | null;
          tally_rules?: number;
          theme_id?: string | null;
          updated_at?: string | null;
          voting_deadline?: string | null;
        };
        Update: {
          book_club_id?: string | null;
          created_at?: string | null;
          details?: string | null;
          finalized_at?: string | null;
          finalized_by?: string | null;
          id?: string;
          is_finalized?: boolean | null;
          meeting_date?: string;
          nomination_deadline?: string | null;
          selected_book_id?: string | null;
          tally_rules?: number;
          theme_id?: string | null;
          updated_at?: string | null;
          voting_deadline?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "meetings_book_club_id_fkey";
            columns: ["book_club_id"];
            isOneToOne: false;
            referencedRelation: "book_clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "meetings_finalized_by_fkey";
            columns: ["finalized_by"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "meetings_selected_book_id_fkey";
            columns: ["selected_book_id"];
            isOneToOne: false;
            referencedRelation: "books";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "meetings_theme_id_fkey";
            columns: ["theme_id"];
            isOneToOne: false;
            referencedRelation: "themes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "meetings_theme_id_fkey";
            columns: ["theme_id"];
            isOneToOne: false;
            referencedRelation: "view_theme_vote_counts";
            referencedColumns: ["theme_id"];
          },
        ];
      };
      members: {
        Row: {
          book_club_id: string | null;
          id: string;
          is_admin: boolean | null;
          joined_at: string | null;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          book_club_id?: string | null;
          id?: string;
          is_admin?: boolean | null;
          joined_at?: string | null;
          user_id?: string | null;
        };
        Update: {
          book_club_id?: string | null;
          id?: string;
          is_admin?: boolean | null;
          joined_at?: string | null;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "members_book_club_id_fkey";
            columns: ["book_club_id"];
            isOneToOne: false;
            referencedRelation: "book_clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      mobile_sessions: {
        Row: {
          created_at: string;
          device_name: string | null;
          id: string;
          last_used_at: string;
          previous_token_hash: string | null;
          refresh_token_hash: string;
          revoked_at: string | null;
          rotated_at: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          device_name?: string | null;
          id?: string;
          last_used_at?: string;
          previous_token_hash?: string | null;
          refresh_token_hash: string;
          revoked_at?: string | null;
          rotated_at?: string | null;
          user_id: string;
        };
        Update: {
          created_at?: string;
          device_name?: string | null;
          id?: string;
          last_used_at?: string;
          previous_token_hash?: string | null;
          refresh_token_hash?: string;
          revoked_at?: string | null;
          rotated_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "mobile_sessions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      notification_opt_outs: {
        Row: {
          category: string;
          created_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          category: string;
          created_at?: string;
          user_id: string;
        };
        Update: {
          category?: string;
          created_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notification_opt_outs_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      oauth_authorization_codes: {
        Row: {
          client_id: string;
          code_challenge: string;
          code_hash: string;
          consumed_at: string | null;
          created_at: string;
          expires_at: string;
          grant_id: string | null;
          redirect_uri: string;
          resource: string;
          scope: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          client_id: string;
          code_challenge: string;
          code_hash: string;
          consumed_at?: string | null;
          created_at?: string;
          expires_at: string;
          grant_id?: string | null;
          redirect_uri: string;
          resource: string;
          scope: string;
          user_id: string;
        };
        Update: {
          client_id?: string;
          code_challenge?: string;
          code_hash?: string;
          consumed_at?: string | null;
          created_at?: string;
          expires_at?: string;
          grant_id?: string | null;
          redirect_uri?: string;
          resource?: string;
          scope?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "oauth_authorization_codes_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "oauth_clients";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "oauth_authorization_codes_grant_id_fkey";
            columns: ["grant_id"];
            isOneToOne: false;
            referencedRelation: "oauth_grants";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "oauth_authorization_codes_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      oauth_clients: {
        Row: {
          client_name: string;
          created_at: string;
          id: string;
          kind: string;
          metadata_fetched_at: string | null;
          redirect_uris: string[];
        };
        ComputedFields: never;
        Insert: {
          client_name: string;
          created_at?: string;
          id: string;
          kind: string;
          metadata_fetched_at?: string | null;
          redirect_uris: string[];
        };
        Update: {
          client_name?: string;
          created_at?: string;
          id?: string;
          kind?: string;
          metadata_fetched_at?: string | null;
          redirect_uris?: string[];
        };
        Relationships: [];
      };
      oauth_grants: {
        Row: {
          client_id: string;
          created_at: string;
          id: string;
          last_used_at: string;
          previous_token_hash: string | null;
          redirect_uri: string;
          refresh_token_hash: string;
          resource: string;
          revoked_at: string | null;
          rotated_at: string | null;
          scope: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          client_id: string;
          created_at?: string;
          id?: string;
          last_used_at?: string;
          previous_token_hash?: string | null;
          redirect_uri: string;
          refresh_token_hash: string;
          resource: string;
          revoked_at?: string | null;
          rotated_at?: string | null;
          scope: string;
          user_id: string;
        };
        Update: {
          client_id?: string;
          created_at?: string;
          id?: string;
          last_used_at?: string;
          previous_token_hash?: string | null;
          redirect_uri?: string;
          refresh_token_hash?: string;
          resource?: string;
          revoked_at?: string | null;
          rotated_at?: string | null;
          scope?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "oauth_grants_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "oauth_clients";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "oauth_grants_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      personal_rankings: {
        Row: {
          book_club_id: string | null;
          book_id: string | null;
          created_at: string | null;
          id: string;
          rank: number | null;
          updated_at: string | null;
          user_id: string | null;
          year: number;
        };
        ComputedFields: never;
        Insert: {
          book_club_id?: string | null;
          book_id?: string | null;
          created_at?: string | null;
          id?: string;
          rank?: number | null;
          updated_at?: string | null;
          user_id?: string | null;
          year: number;
        };
        Update: {
          book_club_id?: string | null;
          book_id?: string | null;
          created_at?: string | null;
          id?: string;
          rank?: number | null;
          updated_at?: string | null;
          user_id?: string | null;
          year?: number;
        };
        Relationships: [
          {
            foreignKeyName: "personal_rankings_book_club_id_fkey";
            columns: ["book_club_id"];
            isOneToOne: false;
            referencedRelation: "book_clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "personal_rankings_book_id_fkey";
            columns: ["book_id"];
            isOneToOne: false;
            referencedRelation: "books";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "personal_rankings_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      push_devices: {
        Row: {
          last_active_at: string;
          session_id: string;
          time_zone: string | null;
          token: string;
        };
        ComputedFields: never;
        Insert: {
          last_active_at?: string;
          session_id: string;
          time_zone?: string | null;
          token: string;
        };
        Update: {
          last_active_at?: string;
          session_id?: string;
          time_zone?: string | null;
          token?: string;
        };
        Relationships: [
          {
            foreignKeyName: "push_devices_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: true;
            referencedRelation: "mobile_sessions";
            referencedColumns: ["id"];
          },
        ];
      };
      push_receipts: {
        Row: {
          id: string;
          sent_at: string;
          token: string;
        };
        ComputedFields: never;
        Insert: {
          id: string;
          sent_at?: string;
          token: string;
        };
        Update: {
          id?: string;
          sent_at?: string;
          token?: string;
        };
        Relationships: [];
      };
      rate_limits: {
        Row: {
          count: number;
          key: string;
          window_start: string;
        };
        ComputedFields: never;
        Insert: {
          count?: number;
          key: string;
          window_start: string;
        };
        Update: {
          count?: number;
          key?: string;
          window_start?: string;
        };
        Relationships: [];
      };
      reports: {
        Row: {
          book_club_id: string | null;
          content: string;
          created_at: string;
          details: string | null;
          id: string;
          kind: string;
          reason: string;
          reported_user_id: string | null;
          reporter_id: string | null;
          resolution: string | null;
          resolved_at: string | null;
          resolved_by: string | null;
          target_id: string;
        };
        ComputedFields: never;
        Insert: {
          book_club_id?: string | null;
          content: string;
          created_at?: string;
          details?: string | null;
          id?: string;
          kind: string;
          reason: string;
          reported_user_id?: string | null;
          reporter_id?: string | null;
          resolution?: string | null;
          resolved_at?: string | null;
          resolved_by?: string | null;
          target_id: string;
        };
        Update: {
          book_club_id?: string | null;
          content?: string;
          created_at?: string;
          details?: string | null;
          id?: string;
          kind?: string;
          reason?: string;
          reported_user_id?: string | null;
          reporter_id?: string | null;
          resolution?: string | null;
          resolved_at?: string | null;
          resolved_by?: string | null;
          target_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reports_book_club_id_fkey";
            columns: ["book_club_id"];
            isOneToOne: false;
            referencedRelation: "book_clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reports_reported_user_id_fkey";
            columns: ["reported_user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reports_reporter_id_fkey";
            columns: ["reporter_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reports_resolved_by_fkey";
            columns: ["resolved_by"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      sent_reminders: {
        Row: {
          kind: string;
          meeting_id: string;
          sent_at: string;
          target: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          kind: string;
          meeting_id: string;
          sent_at?: string;
          target: string;
          user_id: string;
        };
        Update: {
          kind?: string;
          meeting_id?: string;
          sent_at?: string;
          target?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sent_reminders_meeting_id_fkey";
            columns: ["meeting_id"];
            isOneToOne: false;
            referencedRelation: "meetings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sent_reminders_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      theme_votes: {
        Row: {
          created_at: string | null;
          id: string;
          interested: boolean;
          theme_id: string | null;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          id?: string;
          interested?: boolean;
          theme_id?: string | null;
          user_id?: string | null;
        };
        Update: {
          created_at?: string | null;
          id?: string;
          interested?: boolean;
          theme_id?: string | null;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "theme_votes_theme_id_fkey";
            columns: ["theme_id"];
            isOneToOne: false;
            referencedRelation: "themes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "theme_votes_theme_id_fkey";
            columns: ["theme_id"];
            isOneToOne: false;
            referencedRelation: "view_theme_vote_counts";
            referencedColumns: ["theme_id"];
          },
          {
            foreignKeyName: "theme_votes_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      themes: {
        Row: {
          book_club_id: string | null;
          created_at: string | null;
          description: string | null;
          id: string;
          name: string;
          starter_key: string | null;
          submitted_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          book_club_id?: string | null;
          created_at?: string | null;
          description?: string | null;
          id?: string;
          name: string;
          starter_key?: string | null;
          submitted_by?: string | null;
        };
        Update: {
          book_club_id?: string | null;
          created_at?: string | null;
          description?: string | null;
          id?: string;
          name?: string;
          starter_key?: string | null;
          submitted_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "themes_book_club_id_fkey";
            columns: ["book_club_id"];
            isOneToOne: false;
            referencedRelation: "book_clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "themes_submitted_by_fkey";
            columns: ["submitted_by"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      user_blocks: {
        Row: {
          blocked_id: string;
          blocker_id: string;
          created_at: string;
        };
        ComputedFields: never;
        Insert: {
          blocked_id: string;
          blocker_id: string;
          created_at?: string;
        };
        Update: {
          blocked_id?: string;
          blocker_id?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_blocks_blocked_id_fkey";
            columns: ["blocked_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "user_blocks_blocker_id_fkey";
            columns: ["blocker_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      user_libraries: {
        Row: {
          created_at: string;
          library_key: string;
          name: string;
          position: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          library_key: string;
          name: string;
          position: number;
          user_id: string;
        };
        Update: {
          created_at?: string;
          library_key?: string;
          name?: string;
          position?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_libraries_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      users: {
        Row: {
          apple_id: string | null;
          avatar_url: string | null;
          created_at: string | null;
          email: string;
          email_unverified: boolean;
          google_id: string | null;
          id: string;
          is_demo: boolean;
          is_super_admin: boolean;
          name: string;
          password_hash: string | null;
          profile_removed_at: string | null;
          sessions_valid_after: string | null;
          suspended_at: string | null;
          updated_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          apple_id?: string | null;
          avatar_url?: string | null;
          created_at?: string | null;
          email: string;
          email_unverified?: boolean;
          google_id?: string | null;
          id?: string;
          is_demo?: boolean;
          is_super_admin?: boolean;
          name: string;
          password_hash?: string | null;
          profile_removed_at?: string | null;
          sessions_valid_after?: string | null;
          suspended_at?: string | null;
          updated_at?: string | null;
        };
        Update: {
          apple_id?: string | null;
          avatar_url?: string | null;
          created_at?: string | null;
          email?: string;
          email_unverified?: boolean;
          google_id?: string | null;
          id?: string;
          is_demo?: boolean;
          is_super_admin?: boolean;
          name?: string;
          password_hash?: string | null;
          profile_removed_at?: string | null;
          sessions_valid_after?: string | null;
          suspended_at?: string | null;
          updated_at?: string | null;
        };
        Relationships: [];
      };
      votes: {
        Row: {
          book_option_id: string | null;
          created_at: string | null;
          id: string;
          updated_at: string | null;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          book_option_id?: string | null;
          created_at?: string | null;
          id?: string;
          updated_at?: string | null;
          user_id?: string | null;
        };
        Update: {
          book_option_id?: string | null;
          created_at?: string | null;
          id?: string;
          updated_at?: string | null;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "votes_book_option_id_fkey";
            columns: ["book_option_id"];
            isOneToOne: false;
            referencedRelation: "book_options";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "votes_book_option_id_fkey";
            columns: ["book_option_id"];
            isOneToOne: false;
            referencedRelation: "view_vote_counts";
            referencedColumns: ["book_option_id"];
          },
          {
            foreignKeyName: "votes_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      year_reviews: {
        Row: {
          award_settings: NonNullable<Json>;
          book_club_id: string;
          published_at: string | null;
          published_by: string | null;
          updated_at: string;
          year: number;
        };
        ComputedFields: never;
        Insert: {
          award_settings?: NonNullable<Json>;
          book_club_id: string;
          published_at?: string | null;
          published_by?: string | null;
          updated_at?: string;
          year: number;
        };
        Update: {
          award_settings?: NonNullable<Json>;
          book_club_id?: string;
          published_at?: string | null;
          published_by?: string | null;
          updated_at?: string;
          year?: number;
        };
        Relationships: [
          {
            foreignKeyName: "year_reviews_book_club_id_fkey";
            columns: ["book_club_id"];
            isOneToOne: false;
            referencedRelation: "book_clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "year_reviews_published_by_fkey";
            columns: ["published_by"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      view_theme_vote_counts: {
        Row: {
          book_club_id: string | null;
          name: string | null;
          theme_id: string | null;
          vote_count: number | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "themes_book_club_id_fkey";
            columns: ["book_club_id"];
            isOneToOne: false;
            referencedRelation: "book_clubs";
            referencedColumns: ["id"];
          },
        ];
      };
      view_vote_counts: {
        Row: {
          book_id: string | null;
          book_option_id: string | null;
          meeting_id: string | null;
          vote_count: number | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "book_options_book_id_fkey";
            columns: ["book_id"];
            isOneToOne: false;
            referencedRelation: "books";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "book_options_meeting_id_fkey";
            columns: ["meeting_id"];
            isOneToOne: false;
            referencedRelation: "meetings";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Functions: {
      approve_join_request: {
        Args: { p_book_club_id: string; p_user_id: string };
        Returns: boolean;
      };
      assert_meeting_voting_open: {
        Args: { p_meeting_id: string; p_user_id: string };
        Returns: string;
      };
      consume_rate_limit: {
        Args: { p_key: string; p_limit: number; p_window_seconds: number };
        Returns: boolean;
      };
      create_book_club: {
        Args: { p_creator_id: string; p_description?: string; p_name: string };
        Returns: string;
      };
      delete_account: { Args: { p_user_id: string }; Returns: undefined };
      delete_book_club: {
        Args: {
          p_actor_id: string;
          p_book_club_id: string;
          p_confirmation_name: string;
        };
        Returns: undefined;
      };
      delete_expired_credentials: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      join_or_request_club: {
        Args: { p_book_club_id: string; p_message?: string; p_user_id: string };
        Returns: string;
      };
      latest_time_zones: {
        Args: { p_user_ids: string[] };
        Returns: {
          time_zone: string;
          user_id: string;
        }[];
      };
      push_recipients: {
        Args: {
          p_active_since: string;
          p_actor_id?: string;
          p_category: string;
          p_user_ids: string[];
        };
        Returns: {
          time_zone: string;
          token: string;
        }[];
      };
      register_push_device: {
        Args: {
          p_session_id: string;
          p_time_zone?: string;
          p_token: string;
          p_user_id: string;
        };
        Returns: undefined;
      };
      remove_club_member: {
        Args: { p_book_club_id: string; p_user_id: string };
        Returns: boolean;
      };
      replace_demo_club: { Args: { p_data: Json }; Returns: undefined };
      reset_password: {
        Args: { p_password_hash: string; p_token_hash: string };
        Returns: boolean;
      };
      save_meeting_ranked_votes: {
        Args: { p_meeting_id: string; p_rankings: Json; p_user_id: string };
        Returns: undefined;
      };
      save_year_rankings: {
        Args: {
          p_book_club_id: string;
          p_ranked: Json;
          p_unread: string[];
          p_user_id: string;
          p_year: number;
        };
        Returns: undefined;
      };
      set_club_join_policy: {
        Args: {
          p_book_club_id: string;
          p_policy: Database["public"]["Enums"]["club_join_policy"];
        };
        Returns: undefined;
      };
      set_meeting_voting_method: {
        Args: { p_meeting_id: string; p_method: string; p_user_id: string };
        Returns: undefined;
      };
      set_member_admin: {
        Args: {
          p_book_club_id: string;
          p_is_admin: boolean;
          p_user_id: string;
        };
        Returns: boolean;
      };
      set_user_libraries: {
        Args: { p_libraries: Json; p_user_id: string };
        Returns: undefined;
      };
      set_year_review_award: {
        Args: {
          p_award_key: string;
          p_book_club_id: string;
          p_settings: Json;
          p_year: number;
        };
        Returns: undefined;
      };
      suspend_account: { Args: { p_user_id: string }; Returns: undefined };
      toggle_book_vote: {
        Args: { p_book_option_id: string; p_user_id: string };
        Returns: boolean;
      };
      verify_email: { Args: { p_token_hash: string }; Returns: boolean };
      withdraw_from_clubs: { Args: { p_user_id: string }; Returns: undefined };
    };
    Enums: {
      club_join_policy: "invite_only" | "request" | "open";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      club_join_policy: ["invite_only", "request", "open"],
    },
  },
} as const;
