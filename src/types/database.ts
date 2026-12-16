export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      cart_items: {
        Row: {
          added_by: string;
          created_at: string;
          id: string;
          menu_item_id: string;
          notes: string | null;
          quantity: number;
          session_id: string;
        };
        ComputedFields: never;
        Insert: {
          added_by: string;
          created_at?: string;
          id?: string;
          menu_item_id: string;
          notes?: string | null;
          quantity: number;
          session_id: string;
        };
        Update: {
          added_by?: string;
          created_at?: string;
          id?: string;
          menu_item_id?: string;
          notes?: string | null;
          quantity?: number;
          session_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cart_items_menu_item_id_fkey";
            columns: ["menu_item_id"];
            isOneToOne: false;
            referencedRelation: "menu_items";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cart_items_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: false;
            referencedRelation: "table_sessions";
            referencedColumns: ["id"];
          },
        ];
      };
      categories: {
        Row: {
          id: string;
          is_active: boolean;
          name: string;
          sort_order: number;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          is_active?: boolean;
          name: string;
          sort_order?: number;
        };
        Update: {
          id?: string;
          is_active?: boolean;
          name?: string;
          sort_order?: number;
        };
        Relationships: [];
      };
      menu_items: {
        Row: {
          category_id: string;
          description: string;
          dietary_tags: string[];
          id: string;
          image_url: string;
          is_available: boolean;
          name: string;
          plate_diameter_cm: number | null;
          portion_label: string | null;
          prep_time_min: number;
          price_cents: number;
          sort_order: number;
          topdown_image_url: string | null;
        };
        ComputedFields: never;
        Insert: {
          category_id: string;
          description?: string;
          dietary_tags?: string[];
          id?: string;
          image_url: string;
          is_available?: boolean;
          name: string;
          plate_diameter_cm?: number | null;
          portion_label?: string | null;
          prep_time_min?: number;
          price_cents: number;
          sort_order?: number;
          topdown_image_url?: string | null;
        };
        Update: {
          category_id?: string;
          description?: string;
          dietary_tags?: string[];
          id?: string;
          image_url?: string;
          is_available?: boolean;
          name?: string;
          plate_diameter_cm?: number | null;
          portion_label?: string | null;
          prep_time_min?: number;
          price_cents?: number;
          sort_order?: number;
          topdown_image_url?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "menu_items_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
        ];
      };
      order_items: {
        Row: {
          id: string;
          item_name_snapshot: string;
          menu_item_id: string;
          notes: string | null;
          order_id: string;
          quantity: number;
          unit_price_cents: number;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          item_name_snapshot: string;
          menu_item_id: string;
          notes?: string | null;
          order_id: string;
          quantity: number;
          unit_price_cents: number;
        };
        Update: {
          id?: string;
          item_name_snapshot?: string;
          menu_item_id?: string;
          notes?: string | null;
          order_id?: string;
          quantity?: number;
          unit_price_cents?: number;
        };
        Relationships: [
          {
            foreignKeyName: "order_items_menu_item_id_fkey";
            columns: ["menu_item_id"];
            isOneToOne: false;
            referencedRelation: "menu_items";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "order_items_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
      orders: {
        Row: {
          created_at: string;
          id: string;
          notes: string | null;
          order_number: number;
          session_id: string;
          status: string;
          table_id: string;
          total_cents: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          notes?: string | null;
          order_number?: never;
          session_id: string;
          status?: string;
          table_id: string;
          total_cents: number;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          notes?: string | null;
          order_number?: never;
          session_id?: string;
          status?: string;
          table_id?: string;
          total_cents?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "orders_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: false;
            referencedRelation: "table_sessions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "orders_table_id_fkey";
            columns: ["table_id"];
            isOneToOne: false;
            referencedRelation: "tables";
            referencedColumns: ["id"];
          },
        ];
      };
      service_calls: {
        Row: {
          acknowledged_at: string | null;
          call_type: string;
          created_at: string;
          id: string;
          resolved_at: string | null;
          session_id: string;
          status: string;
          table_id: string;
        };
        ComputedFields: never;
        Insert: {
          acknowledged_at?: string | null;
          call_type: string;
          created_at?: string;
          id?: string;
          resolved_at?: string | null;
          session_id: string;
          status?: string;
          table_id: string;
        };
        Update: {
          acknowledged_at?: string | null;
          call_type?: string;
          created_at?: string;
          id?: string;
          resolved_at?: string | null;
          session_id?: string;
          status?: string;
          table_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "service_calls_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: false;
            referencedRelation: "table_sessions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "service_calls_table_id_fkey";
            columns: ["table_id"];
            isOneToOne: false;
            referencedRelation: "tables";
            referencedColumns: ["id"];
          },
        ];
      };
      staff_profiles: {
        Row: {
          display_name: string;
          id: string;
          role: string;
        };
        ComputedFields: never;
        Insert: {
          display_name: string;
          id: string;
          role: string;
        };
        Update: {
          display_name?: string;
          id?: string;
          role?: string;
        };
        Relationships: [];
      };
      table_sessions: {
        Row: {
          closed_at: string | null;
          failed_pin_attempts: number;
          id: string;
          opened_at: string;
          pin_code: string;
          session_token: string;
          status: string;
          table_id: string;
        };
        ComputedFields: never;
        Insert: {
          closed_at?: string | null;
          failed_pin_attempts?: number;
          id?: string;
          opened_at?: string;
          pin_code?: string;
          session_token?: string;
          status?: string;
          table_id: string;
        };
        Update: {
          closed_at?: string | null;
          failed_pin_attempts?: number;
          id?: string;
          opened_at?: string;
          pin_code?: string;
          session_token?: string;
          status?: string;
          table_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "table_sessions_table_id_fkey";
            columns: ["table_id"];
            isOneToOne: false;
            referencedRelation: "tables";
            referencedColumns: ["id"];
          },
        ];
      };
      tables: {
        Row: {
          active_session_id: string | null;
          code: string;
          id: string;
          label: string;
          pos_x: number | null;
          pos_y: number | null;
          seats: number;
          shape: string;
          sort_order: number;
          zone: string;
        };
        ComputedFields: never;
        Insert: {
          active_session_id?: string | null;
          code: string;
          id?: string;
          label: string;
          pos_x?: number | null;
          pos_y?: number | null;
          seats?: number;
          shape?: string;
          sort_order?: number;
          zone: string;
        };
        Update: {
          active_session_id?: string | null;
          code?: string;
          id?: string;
          label?: string;
          pos_x?: number | null;
          pos_y?: number | null;
          seats?: number;
          shape?: string;
          sort_order?: number;
          zone?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tables_active_session_fk";
            columns: ["active_session_id"];
            isOneToOne: false;
            referencedRelation: "table_sessions";
            referencedColumns: ["id"];
          },
        ];
      };
      venue_settings: {
        Row: {
          accent_color: string;
          currency_symbol: string;
          id: string;
          require_table_pin: boolean;
          service_mode: string;
          updated_at: string;
          venue_name: string;
          venue_subtitle: string;
        };
        ComputedFields: never;
        Insert: {
          accent_color?: string;
          currency_symbol?: string;
          id?: string;
          require_table_pin?: boolean;
          service_mode?: string;
          updated_at?: string;
          venue_name?: string;
          venue_subtitle?: string;
        };
        Update: {
          accent_color?: string;
          currency_symbol?: string;
          id?: string;
          require_table_pin?: boolean;
          service_mode?: string;
          updated_at?: string;
          venue_name?: string;
          venue_subtitle?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      close_table: { Args: { p_table_id: string }; Returns: undefined };
      has_role: { Args: { roles: string[] }; Returns: boolean };
      open_table: {
        Args: { p_table_id: string };
        Returns: {
          pin_code: string;
          session_id: string;
        }[];
      };
      place_order: {
        Args: { p_notes?: string; p_session_id: string };
        Returns: {
          id: string;
          order_number: number;
          total_cents: number;
        }[];
      };
      request_service_call: {
        Args: { p_call_type: string; p_session_id: string };
        Returns: {
          acknowledged_at: string;
          call_type: string;
          created: boolean;
          created_at: string;
          id: string;
          resolved_at: string;
          status: string;
        }[];
      };
      reset_demo: {
        Args: Record<PropertyKey, never>;
        Returns: {
          pin_code: string;
          session_id: string;
        }[];
      };
      server_now: { Args: Record<PropertyKey, never>; Returns: string };
      verify_table_pin: { Args: { p_pin: string; p_session_id: string }; Returns: string };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
