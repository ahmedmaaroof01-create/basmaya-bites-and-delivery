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
      athar_admins: {
        Row: {
          created_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      athar_report_status_events: {
        Row: {
          actor_id: string
          created_at: string
          id: string
          new_status: string
          previous_status: string
          report_id: string
        }
        Insert: {
          actor_id: string
          created_at?: string
          id?: string
          new_status: string
          previous_status: string
          report_id: string
        }
        Update: {
          actor_id?: string
          created_at?: string
          id?: string
          new_status?: string
          previous_status?: string
          report_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "athar_report_status_events_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "athar_public_reports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "athar_report_status_events_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "athar_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      athar_reports: {
        Row: {
          area: string | null
          category: string
          city: string
          created_at: string
          details: string | null
          id: string
          kind: string
          location_lat: number | null
          location_lng: number | null
          owner_id: string
          public_code: string
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          area?: string | null
          category: string
          city: string
          created_at?: string
          details?: string | null
          id?: string
          kind: string
          location_lat?: number | null
          location_lng?: number | null
          owner_id: string
          public_code?: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          area?: string | null
          category?: string
          city?: string
          created_at?: string
          details?: string | null
          id?: string
          kind?: string
          location_lat?: number | null
          location_lng?: number | null
          owner_id?: string
          public_code?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      city_food_admins: {
        Row: {
          created_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      city_food_categories: {
        Row: {
          created_at: string
          id: string
          image_url: string | null
          is_active: boolean
          name_ar: string
          name_en: string | null
          slug: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          image_url?: string | null
          is_active?: boolean
          name_ar: string
          name_en?: string | null
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          image_url?: string | null
          is_active?: boolean
          name_ar?: string
          name_en?: string | null
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      city_food_delivery_areas: {
        Row: {
          city_section: string | null
          created_at: string
          delivery_fee: number
          estimated_minutes: number | null
          id: string
          is_active: boolean
          minimum_order: number
          name_ar: string
          name_en: string | null
          sort_order: number
          updated_at: string
        }
        Insert: {
          city_section?: string | null
          created_at?: string
          delivery_fee?: number
          estimated_minutes?: number | null
          id?: string
          is_active?: boolean
          minimum_order?: number
          name_ar: string
          name_en?: string | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          city_section?: string | null
          created_at?: string
          delivery_fee?: number
          estimated_minutes?: number | null
          id?: string
          is_active?: boolean
          minimum_order?: number
          name_ar?: string
          name_en?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      city_food_notifications: {
        Row: {
          body_ar: string
          created_at: string
          event_key: string
          id: string
          is_read: boolean
          order_id: string | null
          title_ar: string
        }
        Insert: {
          body_ar: string
          created_at?: string
          event_key: string
          id?: string
          is_read?: boolean
          order_id?: string | null
          title_ar: string
        }
        Update: {
          body_ar?: string
          created_at?: string
          event_key?: string
          id?: string
          is_read?: boolean
          order_id?: string | null
          title_ar?: string
        }
        Relationships: [
          {
            foreignKeyName: "city_food_notifications_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "city_food_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      city_food_order_items: {
        Row: {
          created_at: string
          id: string
          line_total: number
          order_id: string
          product_id: string | null
          product_name: string
          quantity: number
          selected_options: Json
          unit_price: number
        }
        Insert: {
          created_at?: string
          id?: string
          line_total: number
          order_id: string
          product_id?: string | null
          product_name: string
          quantity: number
          selected_options?: Json
          unit_price: number
        }
        Update: {
          created_at?: string
          id?: string
          line_total?: number
          order_id?: string
          product_id?: string | null
          product_name?: string
          quantity?: number
          selected_options?: Json
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "city_food_order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "city_food_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "city_food_order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "city_food_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "city_food_order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      city_food_order_revisions: {
        Row: {
          created_at: string
          id: string
          note: string | null
          order_id: string
          previous_status: string | null
          proposed_items: Json
          proposed_total: number
          responded_at: string | null
          status: string
        }
        Insert: {
          created_at?: string
          id?: string
          note?: string | null
          order_id: string
          previous_status?: string | null
          proposed_items?: Json
          proposed_total: number
          responded_at?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          note?: string | null
          order_id?: string
          previous_status?: string | null
          proposed_items?: Json
          proposed_total?: number
          responded_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "city_food_order_revisions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "city_food_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      city_food_order_status_events: {
        Row: {
          actor_id: string | null
          created_at: string
          id: string
          new_status: string
          order_id: string
          previous_status: string | null
          reason: string | null
        }
        Insert: {
          actor_id?: string | null
          created_at?: string
          id?: string
          new_status: string
          order_id: string
          previous_status?: string | null
          reason?: string | null
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          id?: string
          new_status?: string
          order_id?: string
          previous_status?: string | null
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "city_food_order_status_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "city_food_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      city_food_order_tracking: {
        Row: {
          created_at: string
          order_id: string
          token_hash: string
        }
        Insert: {
          created_at?: string
          order_id: string
          token_hash: string
        }
        Update: {
          created_at?: string
          order_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "city_food_order_tracking_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "city_food_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      city_food_orders: {
        Row: {
          address_details: string | null
          address_text: string
          admin_note: string | null
          apartment_number: string | null
          building_letter: string | null
          building_number: string | null
          created_at: string
          customer_name: string
          customer_note: string | null
          customer_phone: string
          delivery_area_id: string | null
          delivery_fee: number
          discount: number
          id: string
          notes: string | null
          order_number: number
          payment_method: string | null
          payment_status: string
          source: string
          status: string
          subtotal: number
          total: number
          updated_at: string
        }
        Insert: {
          address_details?: string | null
          address_text: string
          admin_note?: string | null
          apartment_number?: string | null
          building_letter?: string | null
          building_number?: string | null
          created_at?: string
          customer_name: string
          customer_note?: string | null
          customer_phone: string
          delivery_area_id?: string | null
          delivery_fee?: number
          discount?: number
          id?: string
          notes?: string | null
          order_number?: number
          payment_method?: string | null
          payment_status?: string
          source?: string
          status?: string
          subtotal?: number
          total?: number
          updated_at?: string
        }
        Update: {
          address_details?: string | null
          address_text?: string
          admin_note?: string | null
          apartment_number?: string | null
          building_letter?: string | null
          building_number?: string | null
          created_at?: string
          customer_name?: string
          customer_note?: string | null
          customer_phone?: string
          delivery_area_id?: string | null
          delivery_fee?: number
          discount?: number
          id?: string
          notes?: string | null
          order_number?: number
          payment_method?: string | null
          payment_status?: string
          source?: string
          status?: string
          subtotal?: number
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "city_food_orders_delivery_area_id_fkey"
            columns: ["delivery_area_id"]
            isOneToOne: false
            referencedRelation: "city_food_delivery_areas"
            referencedColumns: ["id"]
          },
        ]
      }
      city_food_products: {
        Row: {
          base_price: number
          category_id: string | null
          created_at: string
          currency: string
          description_ar: string | null
          description_en: string | null
          id: string
          image_path: string | null
          image_url: string | null
          is_available: boolean
          is_featured: boolean
          large_price_iqd: number | null
          name_ar: string
          name_en: string | null
          options: Json
          price_iqd: number | null
          sort_order: number
          updated_at: string
        }
        Insert: {
          base_price: number
          category_id?: string | null
          created_at?: string
          currency?: string
          description_ar?: string | null
          description_en?: string | null
          id?: string
          image_path?: string | null
          image_url?: string | null
          is_available?: boolean
          is_featured?: boolean
          large_price_iqd?: number | null
          name_ar: string
          name_en?: string | null
          options?: Json
          price_iqd?: number | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          base_price?: number
          category_id?: string | null
          created_at?: string
          currency?: string
          description_ar?: string | null
          description_en?: string | null
          id?: string
          image_path?: string | null
          image_url?: string | null
          is_available?: boolean
          is_featured?: boolean
          large_price_iqd?: number | null
          name_ar?: string
          name_en?: string | null
          options?: Json
          price_iqd?: number | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "city_food_products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "city_food_products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "city_food_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      city_food_settings: {
        Row: {
          key: string
          updated_at: string
          value: Json
        }
        Insert: {
          key: string
          updated_at?: string
          value?: Json
        }
        Update: {
          key?: string
          updated_at?: string
          value?: Json
        }
        Relationships: []
      }
    }
    Views: {
      athar_public_reports: {
        Row: {
          area: string | null
          category: string | null
          city: string | null
          created_at: string | null
          details: string | null
          id: string | null
          kind: string | null
          public_code: string | null
          status: string | null
          title: string | null
        }
        Insert: {
          area?: string | null
          category?: string | null
          city?: string | null
          created_at?: string | null
          details?: string | null
          id?: string | null
          kind?: string | null
          public_code?: string | null
          status?: string | null
          title?: string | null
        }
        Update: {
          area?: string | null
          category?: string | null
          city?: string | null
          created_at?: string | null
          details?: string | null
          id?: string | null
          kind?: string | null
          public_code?: string | null
          status?: string | null
          title?: string | null
        }
        Relationships: []
      }
      categories: {
        Row: {
          id: string | null
          is_active: boolean | null
          name_ar: string | null
          slug: string | null
          sort_order: number | null
        }
        Insert: {
          id?: string | null
          is_active?: boolean | null
          name_ar?: string | null
          slug?: string | null
          sort_order?: number | null
        }
        Update: {
          id?: string | null
          is_active?: boolean | null
          name_ar?: string | null
          slug?: string | null
          sort_order?: number | null
        }
        Relationships: []
      }
      products: {
        Row: {
          category_id: string | null
          category_slug: string | null
          description_ar: string | null
          id: string | null
          image_path: string | null
          is_available: boolean | null
          large_price_iqd: number | null
          name_ar: string | null
          price_iqd: number | null
          sort_order: number | null
        }
        Relationships: [
          {
            foreignKeyName: "city_food_products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "city_food_products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "city_food_categories"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      athar_admin_set_report_status: {
        Args: { p_new_status: string; p_report_id: string }
        Returns: {
          id: string
          public_code: string
          status: string
          updated_at: string
        }[]
      }
      athar_find_nearby_reports: {
        Args: {
          p_lat: number
          p_limit?: number
          p_lng: number
          p_radius_m?: number
        }
        Returns: {
          approx_distance_km: number
          area: string
          category: string
          city: string
          created_at: string
          id: string
          kind: string
          public_code: string
          status: string
          title: string
        }[]
      }
      city_food_create_order: {
        Args: {
          p_apartment_number: string
          p_building_letter: string
          p_building_number: string
          p_customer_name: string
          p_customer_note: string
          p_customer_phone: string
          p_delivery_fee: number
          p_items: Json
          p_subtotal: number
          p_tracking_token_hash: string
        }
        Returns: {
          order_id: string
          order_number: number
          total: number
        }[]
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
