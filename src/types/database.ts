export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string;
          actor: string;
          after_data: Json | null;
          before_data: Json | null;
          entity_id: string;
          entity_type: string;
          id: string;
          posted_at: string;
          reason: string | null;
          store_id: string;
        };
        Insert: {
          action: string;
          actor: string;
          after_data?: Json | null;
          before_data?: Json | null;
          entity_id: string;
          entity_type: string;
          id?: string;
          posted_at?: string;
          reason?: string | null;
          store_id: string;
        };
        Update: {
          action?: string;
          actor?: string;
          after_data?: Json | null;
          before_data?: Json | null;
          entity_id?: string;
          entity_type?: string;
          id?: string;
          posted_at?: string;
          reason?: string | null;
          store_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'audit_logs_store_id_actor_fkey';
            columns: ['store_id', 'actor'];
            isOneToOne: false;
            referencedRelation: 'store_memberships';
            referencedColumns: ['store_id', 'user_id'];
          },
          {
            foreignKeyName: 'audit_logs_store_id_fkey';
            columns: ['store_id'];
            isOneToOne: false;
            referencedRelation: 'stores';
            referencedColumns: ['id'];
          },
        ];
      };
      categories: {
        Row: {
          active: boolean;
          id: string;
          name: string;
          sort_order: number;
          store_id: string;
          updated_at: string;
          version: number;
        };
        Insert: {
          active: boolean;
          id: string;
          name: string;
          sort_order?: number;
          store_id: string;
          updated_at?: string;
          version?: number;
        };
        Update: {
          active?: boolean;
          id?: string;
          name?: string;
          sort_order?: number;
          store_id?: string;
          updated_at?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'categories_store_id_fkey';
            columns: ['store_id'];
            isOneToOne: false;
            referencedRelation: 'stores';
            referencedColumns: ['id'];
          },
        ];
      };
      expense_categories: {
        Row: {
          active: boolean;
          default_classification: string;
          id: string;
          name: string;
          store_id: string;
          version: number;
        };
        Insert: {
          active?: boolean;
          default_classification: string;
          id?: string;
          name: string;
          store_id: string;
          version?: number;
        };
        Update: {
          active?: boolean;
          default_classification?: string;
          id?: string;
          name?: string;
          store_id?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'expense_categories_store_id_fkey';
            columns: ['store_id'];
            isOneToOne: false;
            referencedRelation: 'stores';
            referencedColumns: ['id'];
          },
        ];
      };
      expense_reversals: {
        Row: {
          actor: string;
          expense_id: string;
          id: string;
          posted_at: string;
          reason: string;
          register_shift_id: string | null;
          store_id: string;
        };
        Insert: {
          actor: string;
          expense_id: string;
          id?: string;
          posted_at?: string;
          reason: string;
          register_shift_id?: string | null;
          store_id: string;
        };
        Update: {
          actor?: string;
          expense_id?: string;
          id?: string;
          posted_at?: string;
          reason?: string;
          register_shift_id?: string | null;
          store_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'expense_reversals_store_id_actor_fkey';
            columns: ['store_id', 'actor'];
            isOneToOne: false;
            referencedRelation: 'store_memberships';
            referencedColumns: ['store_id', 'user_id'];
          },
          {
            foreignKeyName: 'expense_reversals_store_id_expense_id_fkey';
            columns: ['store_id', 'expense_id'];
            isOneToOne: true;
            referencedRelation: 'expense_summary';
            referencedColumns: ['store_id', 'id'];
          },
          {
            foreignKeyName: 'expense_reversals_store_id_expense_id_fkey';
            columns: ['store_id', 'expense_id'];
            isOneToOne: true;
            referencedRelation: 'expenses';
            referencedColumns: ['store_id', 'id'];
          },
          {
            foreignKeyName: 'expense_reversals_store_id_register_shift_id_fkey';
            columns: ['store_id', 'register_shift_id'];
            isOneToOne: false;
            referencedRelation: 'register_shifts';
            referencedColumns: ['store_id', 'id'];
          },
          {
            foreignKeyName: 'expense_reversals_store_id_register_shift_id_fkey';
            columns: ['store_id', 'register_shift_id'];
            isOneToOne: false;
            referencedRelation: 'register_summary';
            referencedColumns: ['store_id', 'id'];
          },
        ];
      };
      expenses: {
        Row: {
          actor: string;
          amount_minor: number;
          category_id: string;
          category_name_snapshot: string;
          classification: string;
          description: string;
          expense_no: number;
          id: string;
          notes: string;
          paid_at: string;
          payment_method: string;
          posted_at: string;
          receipt_path: string;
          register_shift_id: string | null;
          store_id: string;
        };
        Insert: {
          actor: string;
          amount_minor: number;
          category_id: string;
          category_name_snapshot: string;
          classification: string;
          description: string;
          expense_no?: never;
          id: string;
          notes: string;
          paid_at: string;
          payment_method: string;
          posted_at?: string;
          receipt_path?: string;
          register_shift_id?: string | null;
          store_id: string;
        };
        Update: {
          actor?: string;
          amount_minor?: number;
          category_id?: string;
          category_name_snapshot?: string;
          classification?: string;
          description?: string;
          expense_no?: never;
          id?: string;
          notes?: string;
          paid_at?: string;
          payment_method?: string;
          posted_at?: string;
          receipt_path?: string;
          register_shift_id?: string | null;
          store_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'expenses_store_id_actor_fkey';
            columns: ['store_id', 'actor'];
            isOneToOne: false;
            referencedRelation: 'store_memberships';
            referencedColumns: ['store_id', 'user_id'];
          },
          {
            foreignKeyName: 'expenses_store_id_category_id_fkey';
            columns: ['store_id', 'category_id'];
            isOneToOne: false;
            referencedRelation: 'expense_categories';
            referencedColumns: ['store_id', 'id'];
          },
          {
            foreignKeyName: 'expenses_store_id_fkey';
            columns: ['store_id'];
            isOneToOne: false;
            referencedRelation: 'stores';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'expenses_store_id_register_shift_id_fkey';
            columns: ['store_id', 'register_shift_id'];
            isOneToOne: false;
            referencedRelation: 'register_shifts';
            referencedColumns: ['store_id', 'id'];
          },
          {
            foreignKeyName: 'expenses_store_id_register_shift_id_fkey';
            columns: ['store_id', 'register_shift_id'];
            isOneToOne: false;
            referencedRelation: 'register_summary';
            referencedColumns: ['store_id', 'id'];
          },
        ];
      };
      inventory_balances: {
        Row: {
          inventory_value: number;
          item_id: string;
          last_known_unit_cost: number;
          qty: number;
          store_id: string;
          updated_at: string;
          version: number;
        };
        Insert: {
          inventory_value?: number;
          item_id: string;
          last_known_unit_cost?: number;
          qty?: number;
          store_id: string;
          updated_at?: string;
          version?: number;
        };
        Update: {
          inventory_value?: number;
          item_id?: string;
          last_known_unit_cost?: number;
          qty?: number;
          store_id?: string;
          updated_at?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'inventory_balances_store_id_item_id_fkey';
            columns: ['store_id', 'item_id'];
            isOneToOne: true;
            referencedRelation: 'inventory_items';
            referencedColumns: ['store_id', 'id'];
          },
        ];
      };
      inventory_items: {
        Row: {
          active: boolean;
          base_unit: string;
          created_at: string;
          id: string;
          name: string;
          reorder_point: number;
          sku: string;
          store_id: string;
          type: string;
          updated_at: string;
        };
        Insert: {
          active?: boolean;
          base_unit: string;
          created_at?: string;
          id: string;
          name: string;
          reorder_point?: number;
          sku: string;
          store_id: string;
          type: string;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          base_unit?: string;
          created_at?: string;
          id?: string;
          name?: string;
          reorder_point?: number;
          sku?: string;
          store_id?: string;
          type?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'inventory_items_store_id_fkey';
            columns: ['store_id'];
            isOneToOne: false;
            referencedRelation: 'stores';
            referencedColumns: ['id'];
          },
        ];
      };
      inventory_movements: {
        Row: {
          actor: string;
          id: string;
          item_id: string;
          movement_type: string;
          posted_at: string;
          reason: string;
          reference_id: string;
          reference_type: string;
          reversal_of: string | null;
          signed_qty: number;
          signed_value: number;
          store_id: string;
          unit_cost_snapshot: number;
        };
        Insert: {
          actor: string;
          id?: string;
          item_id: string;
          movement_type: string;
          posted_at?: string;
          reason: string;
          reference_id: string;
          reference_type: string;
          reversal_of?: string | null;
          signed_qty: number;
          signed_value: number;
          store_id: string;
          unit_cost_snapshot: number;
        };
        Update: {
          actor?: string;
          id?: string;
          item_id?: string;
          movement_type?: string;
          posted_at?: string;
          reason?: string;
          reference_id?: string;
          reference_type?: string;
          reversal_of?: string | null;
          signed_qty?: number;
          signed_value?: number;
          store_id?: string;
          unit_cost_snapshot?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'inventory_movements_reversal_of_fkey';
            columns: ['reversal_of'];
            isOneToOne: false;
            referencedRelation: 'inventory_movements';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'inventory_movements_store_id_actor_fkey';
            columns: ['store_id', 'actor'];
            isOneToOne: false;
            referencedRelation: 'store_memberships';
            referencedColumns: ['store_id', 'user_id'];
          },
          {
            foreignKeyName: 'inventory_movements_store_id_item_id_fkey';
            columns: ['store_id', 'item_id'];
            isOneToOne: false;
            referencedRelation: 'inventory_items';
            referencedColumns: ['store_id', 'id'];
          },
        ];
      };
      item_unit_conversions: {
        Row: {
          factor_to_base_unit: number;
          id: string;
          item_id: string;
          label: string;
          store_id: string;
        };
        Insert: {
          factor_to_base_unit: number;
          id?: string;
          item_id: string;
          label: string;
          store_id: string;
        };
        Update: {
          factor_to_base_unit?: number;
          id?: string;
          item_id?: string;
          label?: string;
          store_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'item_unit_conversions_store_id_item_id_fkey';
            columns: ['store_id', 'item_id'];
            isOneToOne: false;
            referencedRelation: 'inventory_items';
            referencedColumns: ['store_id', 'id'];
          },
        ];
      };
      kitchen_tickets: {
        Row: {
          created_at: string;
          order_id: string;
          store_id: string;
        };
        Insert: {
          created_at?: string;
          order_id: string;
          store_id: string;
        };
        Update: {
          created_at?: string;
          order_id?: string;
          store_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'kitchen_tickets_store_id_order_id_fkey';
            columns: ['store_id', 'order_id'];
            isOneToOne: false;
            referencedRelation: 'order_financials';
            referencedColumns: ['store_id', 'id'];
          },
          {
            foreignKeyName: 'kitchen_tickets_store_id_order_id_fkey';
            columns: ['store_id', 'order_id'];
            isOneToOne: false;
            referencedRelation: 'orders';
            referencedColumns: ['store_id', 'id'];
          },
        ];
      };
      operation_requests: {
        Row: {
          actor: string;
          created_at: string;
          idempotency_key: string;
          operation: string;
          payload: Json;
          result: Json | null;
          store_id: string;
        };
        Insert: {
          actor: string;
          created_at?: string;
          idempotency_key: string;
          operation: string;
          payload: Json;
          result?: Json | null;
          store_id: string;
        };
        Update: {
          actor?: string;
          created_at?: string;
          idempotency_key?: string;
          operation?: string;
          payload?: Json;
          result?: Json | null;
          store_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'operation_requests_store_id_actor_fkey';
            columns: ['store_id', 'actor'];
            isOneToOne: false;
            referencedRelation: 'store_memberships';
            referencedColumns: ['store_id', 'user_id'];
          },
          {
            foreignKeyName: 'operation_requests_store_id_fkey';
            columns: ['store_id'];
            isOneToOne: false;
            referencedRelation: 'stores';
            referencedColumns: ['id'];
          },
        ];
      };
      order_costs: {
        Row: {
          cogs: number;
          order_id: string;
          store_id: string;
        };
        Insert: {
          cogs: number;
          order_id: string;
          store_id: string;
        };
        Update: {
          cogs?: number;
          order_id?: string;
          store_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'order_costs_store_id_order_id_fkey';
            columns: ['store_id', 'order_id'];
            isOneToOne: true;
            referencedRelation: 'order_financials';
            referencedColumns: ['store_id', 'id'];
          },
          {
            foreignKeyName: 'order_costs_store_id_order_id_fkey';
            columns: ['store_id', 'order_id'];
            isOneToOne: true;
            referencedRelation: 'orders';
            referencedColumns: ['store_id', 'id'];
          },
        ];
      };
      order_item_consumptions: {
        Row: {
          base_unit_snapshot: string;
          item_id: string;
          movement_id: string;
          order_item_id: string;
          qty: number;
          store_id: string;
          unit_cost_snapshot: number;
          value_snapshot: number;
        };
        Insert: {
          base_unit_snapshot: string;
          item_id: string;
          movement_id: string;
          order_item_id: string;
          qty: number;
          store_id: string;
          unit_cost_snapshot: number;
          value_snapshot: number;
        };
        Update: {
          base_unit_snapshot?: string;
          item_id?: string;
          movement_id?: string;
          order_item_id?: string;
          qty?: number;
          store_id?: string;
          unit_cost_snapshot?: number;
          value_snapshot?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'order_item_consumptions_movement_id_fkey';
            columns: ['movement_id'];
            isOneToOne: true;
            referencedRelation: 'inventory_movements';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'order_item_consumptions_store_id_item_id_fkey';
            columns: ['store_id', 'item_id'];
            isOneToOne: false;
            referencedRelation: 'inventory_items';
            referencedColumns: ['store_id', 'id'];
          },
          {
            foreignKeyName: 'order_item_consumptions_store_id_order_item_id_fkey';
            columns: ['store_id', 'order_item_id'];
            isOneToOne: false;
            referencedRelation: 'order_items';
            referencedColumns: ['store_id', 'id'];
          },
        ];
      };
      order_items: {
        Row: {
          category_id: string | null;
          category_name_snapshot: string;
          discount_minor: number;
          flavor: string;
          id: string;
          line_total_minor: number;
          order_id: string;
          portion_size: string;
          product_name: string;
          quantity: number;
          recipe_version_id: string;
          sku: string;
          store_id: string;
          subtotal_minor: number;
          unit_price_minor: number;
          variant_id: string;
          variant_name: string;
        };
        Insert: {
          category_id?: string | null;
          category_name_snapshot?: string;
          discount_minor: number;
          flavor: string;
          id: string;
          line_total_minor: number;
          order_id: string;
          portion_size: string;
          product_name: string;
          quantity: number;
          recipe_version_id: string;
          sku: string;
          store_id: string;
          subtotal_minor: number;
          unit_price_minor: number;
          variant_id: string;
          variant_name: string;
        };
        Update: {
          category_id?: string | null;
          category_name_snapshot?: string;
          discount_minor?: number;
          flavor?: string;
          id?: string;
          line_total_minor?: number;
          order_id?: string;
          portion_size?: string;
          product_name?: string;
          quantity?: number;
          recipe_version_id?: string;
          sku?: string;
          store_id?: string;
          subtotal_minor?: number;
          unit_price_minor?: number;
          variant_id?: string;
          variant_name?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'order_items_category_store_fk';
            columns: ['store_id', 'category_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['store_id', 'id'];
          },
          {
            foreignKeyName: 'order_items_store_id_order_id_fkey';
            columns: ['store_id', 'order_id'];
            isOneToOne: false;
            referencedRelation: 'order_financials';
            referencedColumns: ['store_id', 'id'];
          },
          {
            foreignKeyName: 'order_items_store_id_order_id_fkey';
            columns: ['store_id', 'order_id'];
            isOneToOne: false;
            referencedRelation: 'orders';
            referencedColumns: ['store_id', 'id'];
          },
          {
            foreignKeyName: 'order_items_store_id_recipe_version_id_fkey';
            columns: ['store_id', 'recipe_version_id'];
            isOneToOne: false;
            referencedRelation: 'recipes';
            referencedColumns: ['store_id', 'id'];
          },
          {
            foreignKeyName: 'order_items_store_id_variant_id_fkey';
            columns: ['store_id', 'variant_id'];
            isOneToOne: false;
            referencedRelation: 'product_variants';
            referencedColumns: ['store_id', 'id'];
          },
        ];
      };
      order_refunds: {
        Row: {
          actor: string;
          amount_minor: number;
          id: string;
          method: string;
          order_id: string;
          posted_at: string;
          reason: string;
          register_shift_id: string | null;
          store_id: string;
        };
        Insert: {
          actor: string;
          amount_minor: number;
          id?: string;
          method: string;
          order_id: string;
          posted_at?: string;
          reason: string;
          register_shift_id?: string | null;
          store_id: string;
        };
        Update: {
          actor?: string;
          amount_minor?: number;
          id?: string;
          method?: string;
          order_id?: string;
          posted_at?: string;
          reason?: string;
          register_shift_id?: string | null;
          store_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'order_refunds_store_id_actor_fkey';
            columns: ['store_id', 'actor'];
            isOneToOne: false;
            referencedRelation: 'store_memberships';
            referencedColumns: ['store_id', 'user_id'];
          },
          {
            foreignKeyName: 'order_refunds_store_id_order_id_fkey';
            columns: ['store_id', 'order_id'];
            isOneToOne: false;
            referencedRelation: 'order_financials';
            referencedColumns: ['store_id', 'id'];
          },
          {
            foreignKeyName: 'order_refunds_store_id_order_id_fkey';
            columns: ['store_id', 'order_id'];
            isOneToOne: false;
            referencedRelation: 'orders';
            referencedColumns: ['store_id', 'id'];
          },
          {
            foreignKeyName: 'order_refunds_store_id_register_shift_id_fkey';
            columns: ['store_id', 'register_shift_id'];
            isOneToOne: false;
            referencedRelation: 'register_shifts';
            referencedColumns: ['store_id', 'id'];
          },
          {
            foreignKeyName: 'order_refunds_store_id_register_shift_id_fkey';
            columns: ['store_id', 'register_shift_id'];
            isOneToOne: false;
            referencedRelation: 'register_summary';
            referencedColumns: ['store_id', 'id'];
          },
        ];
      };
      order_stock_returns: {
        Row: {
          actor: string;
          base_unit_snapshot: string;
          id: string;
          item_id: string;
          movement_id: string;
          order_item_id: string;
          original_movement_id: string;
          posted_at: string;
          qty: number;
          reason: string;
          store_id: string;
          value_snapshot: number;
        };
        Insert: {
          actor: string;
          base_unit_snapshot: string;
          id?: string;
          item_id: string;
          movement_id: string;
          order_item_id: string;
          original_movement_id: string;
          posted_at?: string;
          qty: number;
          reason: string;
          store_id: string;
          value_snapshot: number;
        };
        Update: {
          actor?: string;
          base_unit_snapshot?: string;
          id?: string;
          item_id?: string;
          movement_id?: string;
          order_item_id?: string;
          original_movement_id?: string;
          posted_at?: string;
          qty?: number;
          reason?: string;
          store_id?: string;
          value_snapshot?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'order_stock_returns_movement_id_fkey';
            columns: ['movement_id'];
            isOneToOne: true;
            referencedRelation: 'inventory_movements';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'order_stock_returns_original_movement_id_fkey';
            columns: ['original_movement_id'];
            isOneToOne: false;
            referencedRelation: 'inventory_movements';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'order_stock_returns_store_id_actor_fkey';
            columns: ['store_id', 'actor'];
            isOneToOne: false;
            referencedRelation: 'store_memberships';
            referencedColumns: ['store_id', 'user_id'];
          },
          {
            foreignKeyName: 'order_stock_returns_store_id_order_item_id_item_id_fkey';
            columns: ['store_id', 'order_item_id', 'item_id'];
            isOneToOne: false;
            referencedRelation: 'order_item_consumptions';
            referencedColumns: ['store_id', 'order_item_id', 'item_id'];
          },
          {
            foreignKeyName: 'order_stock_returns_store_id_order_item_id_item_id_fkey';
            columns: ['store_id', 'order_item_id', 'item_id'];
            isOneToOne: false;
            referencedRelation: 'order_return_availability';
            referencedColumns: ['store_id', 'order_item_id', 'item_id'];
          },
        ];
      };
      orders: {
        Row: {
          actor: string;
          discount_minor: number;
          id: string;
          notes: string;
          order_no: number;
          order_type: string;
          paid_at: string;
          receipt_profile: Json;
          register_shift_id: string;
          status: string;
          store_id: string;
          subtotal_minor: number;
          total_minor: number;
        };
        Insert: {
          actor: string;
          discount_minor: number;
          id: string;
          notes: string;
          order_no?: never;
          order_type: string;
          paid_at?: string;
          receipt_profile?: Json;
          register_shift_id: string;
          status?: string;
          store_id: string;
          subtotal_minor: number;
          total_minor: number;
        };
        Update: {
          actor?: string;
          discount_minor?: number;
          id?: string;
          notes?: string;
          order_no?: never;
          order_type?: string;
          paid_at?: string;
          receipt_profile?: Json;
          register_shift_id?: string;
          status?: string;
          store_id?: string;
          subtotal_minor?: number;
          total_minor?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'orders_store_id_actor_fkey';
            columns: ['store_id', 'actor'];
            isOneToOne: false;
            referencedRelation: 'store_memberships';
            referencedColumns: ['store_id', 'user_id'];
          },
          {
            foreignKeyName: 'orders_store_id_fkey';
            columns: ['store_id'];
            isOneToOne: false;
            referencedRelation: 'stores';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'orders_store_id_register_shift_id_fkey';
            columns: ['store_id', 'register_shift_id'];
            isOneToOne: false;
            referencedRelation: 'register_shifts';
            referencedColumns: ['store_id', 'id'];
          },
          {
            foreignKeyName: 'orders_store_id_register_shift_id_fkey';
            columns: ['store_id', 'register_shift_id'];
            isOneToOne: false;
            referencedRelation: 'register_summary';
            referencedColumns: ['store_id', 'id'];
          },
        ];
      };
      payments: {
        Row: {
          actor: string;
          amount_minor: number;
          cash_tendered_minor: number | null;
          change_minor: number;
          external_reference: string;
          id: string;
          method: string;
          order_id: string;
          posted_at: string;
          store_id: string;
        };
        Insert: {
          actor: string;
          amount_minor: number;
          cash_tendered_minor?: number | null;
          change_minor: number;
          external_reference: string;
          id?: string;
          method: string;
          order_id: string;
          posted_at?: string;
          store_id: string;
        };
        Update: {
          actor?: string;
          amount_minor?: number;
          cash_tendered_minor?: number | null;
          change_minor?: number;
          external_reference?: string;
          id?: string;
          method?: string;
          order_id?: string;
          posted_at?: string;
          store_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'payments_store_id_actor_fkey';
            columns: ['store_id', 'actor'];
            isOneToOne: false;
            referencedRelation: 'store_memberships';
            referencedColumns: ['store_id', 'user_id'];
          },
          {
            foreignKeyName: 'payments_store_id_order_id_fkey';
            columns: ['store_id', 'order_id'];
            isOneToOne: true;
            referencedRelation: 'order_financials';
            referencedColumns: ['store_id', 'id'];
          },
          {
            foreignKeyName: 'payments_store_id_order_id_fkey';
            columns: ['store_id', 'order_id'];
            isOneToOne: true;
            referencedRelation: 'orders';
            referencedColumns: ['store_id', 'id'];
          },
        ];
      };
      product_variants: {
        Row: {
          active: boolean;
          flavor: string;
          id: string;
          name: string;
          portion_size: string;
          price_minor: number;
          product_id: string;
          sku: string;
          store_id: string;
          updated_at: string;
          version: number;
        };
        Insert: {
          active: boolean;
          flavor?: string;
          id: string;
          name: string;
          portion_size?: string;
          price_minor: number;
          product_id: string;
          sku: string;
          store_id: string;
          updated_at?: string;
          version?: number;
        };
        Update: {
          active?: boolean;
          flavor?: string;
          id?: string;
          name?: string;
          portion_size?: string;
          price_minor?: number;
          product_id?: string;
          sku?: string;
          store_id?: string;
          updated_at?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'product_variants_store_id_fkey';
            columns: ['store_id'];
            isOneToOne: false;
            referencedRelation: 'stores';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'product_variants_store_id_product_id_fkey';
            columns: ['store_id', 'product_id'];
            isOneToOne: false;
            referencedRelation: 'products';
            referencedColumns: ['store_id', 'id'];
          },
        ];
      };
      production_batch_inputs: {
        Row: {
          actual_qty: number;
          base_unit_snapshot: string;
          batch_id: string;
          cost_snapshot: number;
          item_id: string;
          movement_id: string;
          store_id: string;
        };
        Insert: {
          actual_qty: number;
          base_unit_snapshot: string;
          batch_id: string;
          cost_snapshot: number;
          item_id: string;
          movement_id: string;
          store_id: string;
        };
        Update: {
          actual_qty?: number;
          base_unit_snapshot?: string;
          batch_id?: string;
          cost_snapshot?: number;
          item_id?: string;
          movement_id?: string;
          store_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'production_batch_inputs_movement_id_fkey';
            columns: ['movement_id'];
            isOneToOne: false;
            referencedRelation: 'inventory_movements';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'production_batch_inputs_store_id_batch_id_fkey';
            columns: ['store_id', 'batch_id'];
            isOneToOne: false;
            referencedRelation: 'production_batches';
            referencedColumns: ['store_id', 'id'];
          },
          {
            foreignKeyName: 'production_batch_inputs_store_id_item_id_fkey';
            columns: ['store_id', 'item_id'];
            isOneToOne: false;
            referencedRelation: 'inventory_items';
            referencedColumns: ['store_id', 'id'];
          },
        ];
      };
      production_batches: {
        Row: {
          actor: string;
          actual_total_cost: number;
          actual_yield_qty: number;
          document_no: number;
          id: string;
          output_item_id: string;
          output_movement_id: string | null;
          output_unit_snapshot: string;
          planned_qty: number;
          posted_at: string;
          reason: string;
          recipe_id: string;
          recipe_version: number;
          status: string;
          store_id: string;
        };
        Insert: {
          actor: string;
          actual_total_cost: number;
          actual_yield_qty: number;
          document_no?: never;
          id: string;
          output_item_id: string;
          output_movement_id?: string | null;
          output_unit_snapshot: string;
          planned_qty: number;
          posted_at?: string;
          reason: string;
          recipe_id: string;
          recipe_version: number;
          status: string;
          store_id: string;
        };
        Update: {
          actor?: string;
          actual_total_cost?: number;
          actual_yield_qty?: number;
          document_no?: never;
          id?: string;
          output_item_id?: string;
          output_movement_id?: string | null;
          output_unit_snapshot?: string;
          planned_qty?: number;
          posted_at?: string;
          reason?: string;
          recipe_id?: string;
          recipe_version?: number;
          status?: string;
          store_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'production_batches_output_movement_id_fkey';
            columns: ['output_movement_id'];
            isOneToOne: false;
            referencedRelation: 'inventory_movements';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'production_batches_store_id_actor_fkey';
            columns: ['store_id', 'actor'];
            isOneToOne: false;
            referencedRelation: 'store_memberships';
            referencedColumns: ['store_id', 'user_id'];
          },
          {
            foreignKeyName: 'production_batches_store_id_fkey';
            columns: ['store_id'];
            isOneToOne: false;
            referencedRelation: 'stores';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'production_batches_store_id_output_item_id_fkey';
            columns: ['store_id', 'output_item_id'];
            isOneToOne: false;
            referencedRelation: 'inventory_items';
            referencedColumns: ['store_id', 'id'];
          },
          {
            foreignKeyName: 'production_batches_store_id_recipe_id_fkey';
            columns: ['store_id', 'recipe_id'];
            isOneToOne: false;
            referencedRelation: 'recipes';
            referencedColumns: ['store_id', 'id'];
          },
        ];
      };
      products: {
        Row: {
          active: boolean;
          category_id: string;
          description: string;
          id: string;
          image_path: string;
          name: string;
          store_id: string;
          updated_at: string;
          version: number;
        };
        Insert: {
          active: boolean;
          category_id: string;
          description?: string;
          id: string;
          image_path?: string;
          name: string;
          store_id: string;
          updated_at?: string;
          version?: number;
        };
        Update: {
          active?: boolean;
          category_id?: string;
          description?: string;
          id?: string;
          image_path?: string;
          name?: string;
          store_id?: string;
          updated_at?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'products_store_id_category_id_fkey';
            columns: ['store_id', 'category_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['store_id', 'id'];
          },
          {
            foreignKeyName: 'products_store_id_fkey';
            columns: ['store_id'];
            isOneToOne: false;
            referencedRelation: 'stores';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          display_name: string;
          id: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          display_name: string;
          id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          display_name?: string;
          id?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      purchase_items: {
        Row: {
          base_qty: number;
          base_unit_snapshot: string;
          conversion_snapshot: number;
          entered_qty: number;
          entered_unit: string;
          item_id: string;
          line_total_minor: number;
          purchase_id: string;
          receipt_balance_version: number | null;
          store_id: string;
        };
        Insert: {
          base_qty: number;
          base_unit_snapshot: string;
          conversion_snapshot: number;
          entered_qty: number;
          entered_unit: string;
          item_id: string;
          line_total_minor: number;
          purchase_id: string;
          receipt_balance_version?: number | null;
          store_id: string;
        };
        Update: {
          base_qty?: number;
          base_unit_snapshot?: string;
          conversion_snapshot?: number;
          entered_qty?: number;
          entered_unit?: string;
          item_id?: string;
          line_total_minor?: number;
          purchase_id?: string;
          receipt_balance_version?: number | null;
          store_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'purchase_items_store_id_item_id_fkey';
            columns: ['store_id', 'item_id'];
            isOneToOne: false;
            referencedRelation: 'inventory_items';
            referencedColumns: ['store_id', 'id'];
          },
          {
            foreignKeyName: 'purchase_items_store_id_purchase_id_fkey';
            columns: ['store_id', 'purchase_id'];
            isOneToOne: false;
            referencedRelation: 'purchase_balances';
            referencedColumns: ['store_id', 'id'];
          },
          {
            foreignKeyName: 'purchase_items_store_id_purchase_id_fkey';
            columns: ['store_id', 'purchase_id'];
            isOneToOne: false;
            referencedRelation: 'purchases';
            referencedColumns: ['store_id', 'id'];
          },
        ];
      };
      purchase_returns: {
        Row: {
          actor: string;
          base_qty: number;
          id: string;
          item_id: string;
          movement_id: string;
          posted_at: string;
          purchase_id: string;
          reason: string;
          stock_value: number;
          store_id: string;
          supplier_credit_minor: number;
          valuation_variance: number;
        };
        Insert: {
          actor: string;
          base_qty: number;
          id?: string;
          item_id: string;
          movement_id: string;
          posted_at?: string;
          purchase_id: string;
          reason: string;
          stock_value: number;
          store_id: string;
          supplier_credit_minor: number;
          valuation_variance: number;
        };
        Update: {
          actor?: string;
          base_qty?: number;
          id?: string;
          item_id?: string;
          movement_id?: string;
          posted_at?: string;
          purchase_id?: string;
          reason?: string;
          stock_value?: number;
          store_id?: string;
          supplier_credit_minor?: number;
          valuation_variance?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'purchase_returns_movement_id_fkey';
            columns: ['movement_id'];
            isOneToOne: false;
            referencedRelation: 'inventory_movements';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'purchase_returns_store_id_actor_fkey';
            columns: ['store_id', 'actor'];
            isOneToOne: false;
            referencedRelation: 'store_memberships';
            referencedColumns: ['store_id', 'user_id'];
          },
          {
            foreignKeyName: 'purchase_returns_store_id_purchase_id_item_id_fkey';
            columns: ['store_id', 'purchase_id', 'item_id'];
            isOneToOne: false;
            referencedRelation: 'purchase_items';
            referencedColumns: ['store_id', 'purchase_id', 'item_id'];
          },
        ];
      };
      purchases: {
        Row: {
          actor: string;
          created_at: string;
          document_no: number;
          id: string;
          notes: string;
          posted_at: string | null;
          receipt_date: string;
          status: string;
          store_id: string;
          supplier_id: string;
          supplier_reference: string;
          total_minor: number;
          version: number;
        };
        Insert: {
          actor: string;
          created_at?: string;
          document_no?: never;
          id: string;
          notes: string;
          posted_at?: string | null;
          receipt_date: string;
          status?: string;
          store_id: string;
          supplier_id: string;
          supplier_reference: string;
          total_minor?: number;
          version?: number;
        };
        Update: {
          actor?: string;
          created_at?: string;
          document_no?: never;
          id?: string;
          notes?: string;
          posted_at?: string | null;
          receipt_date?: string;
          status?: string;
          store_id?: string;
          supplier_id?: string;
          supplier_reference?: string;
          total_minor?: number;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'purchases_store_id_actor_fkey';
            columns: ['store_id', 'actor'];
            isOneToOne: false;
            referencedRelation: 'store_memberships';
            referencedColumns: ['store_id', 'user_id'];
          },
          {
            foreignKeyName: 'purchases_store_id_fkey';
            columns: ['store_id'];
            isOneToOne: false;
            referencedRelation: 'stores';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'purchases_store_id_supplier_id_fkey';
            columns: ['store_id', 'supplier_id'];
            isOneToOne: false;
            referencedRelation: 'supplier_balances';
            referencedColumns: ['store_id', 'id'];
          },
          {
            foreignKeyName: 'purchases_store_id_supplier_id_fkey';
            columns: ['store_id', 'supplier_id'];
            isOneToOne: false;
            referencedRelation: 'suppliers';
            referencedColumns: ['store_id', 'id'];
          },
        ];
      };
      recipe_items: {
        Row: {
          base_qty: number;
          base_unit_snapshot: string;
          conversion_snapshot: number;
          entered_qty: number;
          entered_unit: string;
          input_item_id: string;
          recipe_id: string;
          store_id: string;
        };
        Insert: {
          base_qty: number;
          base_unit_snapshot: string;
          conversion_snapshot: number;
          entered_qty: number;
          entered_unit: string;
          input_item_id: string;
          recipe_id: string;
          store_id: string;
        };
        Update: {
          base_qty?: number;
          base_unit_snapshot?: string;
          conversion_snapshot?: number;
          entered_qty?: number;
          entered_unit?: string;
          input_item_id?: string;
          recipe_id?: string;
          store_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'recipe_items_store_id_input_item_id_fkey';
            columns: ['store_id', 'input_item_id'];
            isOneToOne: false;
            referencedRelation: 'inventory_items';
            referencedColumns: ['store_id', 'id'];
          },
          {
            foreignKeyName: 'recipe_items_store_id_recipe_id_fkey';
            columns: ['store_id', 'recipe_id'];
            isOneToOne: false;
            referencedRelation: 'recipes';
            referencedColumns: ['store_id', 'id'];
          },
        ];
      };
      recipes: {
        Row: {
          activated_at: string | null;
          created_at: string;
          id: string;
          kind: string;
          name: string;
          output_item_id: string | null;
          output_unit_snapshot: string;
          revision: number;
          status: string;
          store_id: string;
          target_variant_id: string | null;
          version: number;
          yield_base_qty: number;
        };
        Insert: {
          activated_at?: string | null;
          created_at?: string;
          id: string;
          kind: string;
          name: string;
          output_item_id?: string | null;
          output_unit_snapshot: string;
          revision?: number;
          status?: string;
          store_id: string;
          target_variant_id?: string | null;
          version?: number;
          yield_base_qty: number;
        };
        Update: {
          activated_at?: string | null;
          created_at?: string;
          id?: string;
          kind?: string;
          name?: string;
          output_item_id?: string | null;
          output_unit_snapshot?: string;
          revision?: number;
          status?: string;
          store_id?: string;
          target_variant_id?: string | null;
          version?: number;
          yield_base_qty?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'recipes_store_id_fkey';
            columns: ['store_id'];
            isOneToOne: false;
            referencedRelation: 'stores';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'recipes_store_id_output_item_id_fkey';
            columns: ['store_id', 'output_item_id'];
            isOneToOne: false;
            referencedRelation: 'inventory_items';
            referencedColumns: ['store_id', 'id'];
          },
          {
            foreignKeyName: 'recipes_store_id_target_variant_id_fkey';
            columns: ['store_id', 'target_variant_id'];
            isOneToOne: false;
            referencedRelation: 'product_variants';
            referencedColumns: ['store_id', 'id'];
          },
        ];
      };
      register_movements: {
        Row: {
          actor: string;
          amount_minor: number;
          id: string;
          kind: string;
          posted_at: string;
          reason: string;
          reference_id: string;
          reference_type: string;
          shift_id: string;
          store_id: string;
        };
        Insert: {
          actor: string;
          amount_minor: number;
          id?: string;
          kind: string;
          posted_at?: string;
          reason: string;
          reference_id: string;
          reference_type: string;
          shift_id: string;
          store_id: string;
        };
        Update: {
          actor?: string;
          amount_minor?: number;
          id?: string;
          kind?: string;
          posted_at?: string;
          reason?: string;
          reference_id?: string;
          reference_type?: string;
          shift_id?: string;
          store_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'register_movements_store_id_actor_fkey';
            columns: ['store_id', 'actor'];
            isOneToOne: false;
            referencedRelation: 'store_memberships';
            referencedColumns: ['store_id', 'user_id'];
          },
          {
            foreignKeyName: 'register_movements_store_id_shift_id_fkey';
            columns: ['store_id', 'shift_id'];
            isOneToOne: false;
            referencedRelation: 'register_shifts';
            referencedColumns: ['store_id', 'id'];
          },
          {
            foreignKeyName: 'register_movements_store_id_shift_id_fkey';
            columns: ['store_id', 'shift_id'];
            isOneToOne: false;
            referencedRelation: 'register_summary';
            referencedColumns: ['store_id', 'id'];
          },
        ];
      };
      register_shifts: {
        Row: {
          cashier_id: string;
          closed_at: string | null;
          counted_minor: number | null;
          difference_minor: number | null;
          discrepancy_note: string | null;
          document_no: number;
          expected_minor: number | null;
          id: string;
          opened_at: string;
          opening_minor: number;
          status: string;
          store_id: string;
        };
        Insert: {
          cashier_id: string;
          closed_at?: string | null;
          counted_minor?: number | null;
          difference_minor?: number | null;
          discrepancy_note?: string | null;
          document_no?: never;
          expected_minor?: number | null;
          id: string;
          opened_at?: string;
          opening_minor: number;
          status?: string;
          store_id: string;
        };
        Update: {
          cashier_id?: string;
          closed_at?: string | null;
          counted_minor?: number | null;
          difference_minor?: number | null;
          discrepancy_note?: string | null;
          document_no?: never;
          expected_minor?: number | null;
          id?: string;
          opened_at?: string;
          opening_minor?: number;
          status?: string;
          store_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'register_shifts_store_id_cashier_id_fkey';
            columns: ['store_id', 'cashier_id'];
            isOneToOne: false;
            referencedRelation: 'store_memberships';
            referencedColumns: ['store_id', 'user_id'];
          },
          {
            foreignKeyName: 'register_shifts_store_id_fkey';
            columns: ['store_id'];
            isOneToOne: false;
            referencedRelation: 'stores';
            referencedColumns: ['id'];
          },
        ];
      };
      stock_count_items: {
        Row: {
          base_unit_snapshot: string;
          count_id: string;
          counted_qty: number | null;
          difference_qty: number | null;
          expected_balance_version: number;
          expected_qty: number;
          item_id: string;
          store_id: string;
        };
        Insert: {
          base_unit_snapshot: string;
          count_id: string;
          counted_qty?: number | null;
          difference_qty?: number | null;
          expected_balance_version: number;
          expected_qty: number;
          item_id: string;
          store_id: string;
        };
        Update: {
          base_unit_snapshot?: string;
          count_id?: string;
          counted_qty?: number | null;
          difference_qty?: number | null;
          expected_balance_version?: number;
          expected_qty?: number;
          item_id?: string;
          store_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'stock_count_items_store_id_count_id_fkey';
            columns: ['store_id', 'count_id'];
            isOneToOne: false;
            referencedRelation: 'stock_counts';
            referencedColumns: ['store_id', 'id'];
          },
          {
            foreignKeyName: 'stock_count_items_store_id_item_id_fkey';
            columns: ['store_id', 'item_id'];
            isOneToOne: false;
            referencedRelation: 'inventory_items';
            referencedColumns: ['store_id', 'id'];
          },
        ];
      };
      stock_counts: {
        Row: {
          actor: string;
          counted_at: string;
          document_no: number;
          id: string;
          posted_at: string | null;
          reason: string;
          status: string;
          store_id: string;
        };
        Insert: {
          actor: string;
          counted_at?: string;
          document_no?: never;
          id: string;
          posted_at?: string | null;
          reason: string;
          status?: string;
          store_id: string;
        };
        Update: {
          actor?: string;
          counted_at?: string;
          document_no?: never;
          id?: string;
          posted_at?: string | null;
          reason?: string;
          status?: string;
          store_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'stock_counts_store_id_actor_fkey';
            columns: ['store_id', 'actor'];
            isOneToOne: false;
            referencedRelation: 'store_memberships';
            referencedColumns: ['store_id', 'user_id'];
          },
          {
            foreignKeyName: 'stock_counts_store_id_fkey';
            columns: ['store_id'];
            isOneToOne: false;
            referencedRelation: 'stores';
            referencedColumns: ['id'];
          },
        ];
      };
      store_memberships: {
        Row: {
          active: boolean;
          created_at: string;
          role: string;
          store_id: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          active?: boolean;
          created_at?: string;
          role: string;
          store_id: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          active?: boolean;
          created_at?: string;
          role?: string;
          store_id?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'store_memberships_store_id_fkey';
            columns: ['store_id'];
            isOneToOne: false;
            referencedRelation: 'stores';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'store_memberships_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      stores: {
        Row: {
          address: string | null;
          contact_email: string | null;
          contact_phone: string | null;
          created_at: string;
          currency: string;
          default_payment_method: string;
          id: string;
          logo_path: string;
          name: string;
          receipt_footer: string;
          receipt_header: string;
          settings_version: number;
          timezone: string;
          updated_at: string;
        };
        Insert: {
          address?: string | null;
          contact_email?: string | null;
          contact_phone?: string | null;
          created_at?: string;
          currency?: string;
          default_payment_method?: string;
          id?: string;
          logo_path?: string;
          name: string;
          receipt_footer?: string;
          receipt_header?: string;
          settings_version?: number;
          timezone?: string;
          updated_at?: string;
        };
        Update: {
          address?: string | null;
          contact_email?: string | null;
          contact_phone?: string | null;
          created_at?: string;
          currency?: string;
          default_payment_method?: string;
          id?: string;
          logo_path?: string;
          name?: string;
          receipt_footer?: string;
          receipt_header?: string;
          settings_version?: number;
          timezone?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      supplier_payments: {
        Row: {
          actor: string;
          amount_minor: number;
          id: string;
          kind: string;
          method: string;
          posted_at: string;
          purchase_id: string;
          reason: string;
          reference: string;
          store_id: string;
        };
        Insert: {
          actor: string;
          amount_minor: number;
          id?: string;
          kind: string;
          method: string;
          posted_at?: string;
          purchase_id: string;
          reason: string;
          reference?: string;
          store_id: string;
        };
        Update: {
          actor?: string;
          amount_minor?: number;
          id?: string;
          kind?: string;
          method?: string;
          posted_at?: string;
          purchase_id?: string;
          reason?: string;
          reference?: string;
          store_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'supplier_payments_store_id_actor_fkey';
            columns: ['store_id', 'actor'];
            isOneToOne: false;
            referencedRelation: 'store_memberships';
            referencedColumns: ['store_id', 'user_id'];
          },
          {
            foreignKeyName: 'supplier_payments_store_id_purchase_id_fkey';
            columns: ['store_id', 'purchase_id'];
            isOneToOne: false;
            referencedRelation: 'purchase_balances';
            referencedColumns: ['store_id', 'id'];
          },
          {
            foreignKeyName: 'supplier_payments_store_id_purchase_id_fkey';
            columns: ['store_id', 'purchase_id'];
            isOneToOne: false;
            referencedRelation: 'purchases';
            referencedColumns: ['store_id', 'id'];
          },
        ];
      };
      suppliers: {
        Row: {
          active: boolean;
          address: string;
          contact: string;
          email: string;
          id: string;
          name: string;
          notes: string;
          phone: string;
          store_id: string;
          updated_at: string;
        };
        Insert: {
          active?: boolean;
          address?: string;
          contact?: string;
          email?: string;
          id: string;
          name: string;
          notes?: string;
          phone?: string;
          store_id: string;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          address?: string;
          contact?: string;
          email?: string;
          id?: string;
          name?: string;
          notes?: string;
          phone?: string;
          store_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'suppliers_store_id_fkey';
            columns: ['store_id'];
            isOneToOne: false;
            referencedRelation: 'stores';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      expense_summary: {
        Row: {
          actor: string | null;
          amount_minor: number | null;
          category_id: string | null;
          category_name_snapshot: string | null;
          classification: string | null;
          description: string | null;
          expense_no: number | null;
          id: string | null;
          notes: string | null;
          paid_at: string | null;
          payment_method: string | null;
          posted_at: string | null;
          receipt_path: string | null;
          register_shift_id: string | null;
          reversal_id: string | null;
          reversal_reason: string | null;
          reversed_at: string | null;
          status: string | null;
          store_id: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'expenses_store_id_actor_fkey';
            columns: ['store_id', 'actor'];
            isOneToOne: false;
            referencedRelation: 'store_memberships';
            referencedColumns: ['store_id', 'user_id'];
          },
          {
            foreignKeyName: 'expenses_store_id_category_id_fkey';
            columns: ['store_id', 'category_id'];
            isOneToOne: false;
            referencedRelation: 'expense_categories';
            referencedColumns: ['store_id', 'id'];
          },
          {
            foreignKeyName: 'expenses_store_id_fkey';
            columns: ['store_id'];
            isOneToOne: false;
            referencedRelation: 'stores';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'expenses_store_id_register_shift_id_fkey';
            columns: ['store_id', 'register_shift_id'];
            isOneToOne: false;
            referencedRelation: 'register_shifts';
            referencedColumns: ['store_id', 'id'];
          },
          {
            foreignKeyName: 'expenses_store_id_register_shift_id_fkey';
            columns: ['store_id', 'register_shift_id'];
            isOneToOne: false;
            referencedRelation: 'register_summary';
            referencedColumns: ['store_id', 'id'];
          },
        ];
      };
      order_financials: {
        Row: {
          actor: string | null;
          discount_minor: number | null;
          financial_status: string | null;
          id: string | null;
          net_paid_minor: number | null;
          notes: string | null;
          order_no: number | null;
          order_type: string | null;
          paid_at: string | null;
          refunded_minor: number | null;
          register_shift_id: string | null;
          status: string | null;
          store_id: string | null;
          subtotal_minor: number | null;
          total_minor: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'orders_store_id_actor_fkey';
            columns: ['store_id', 'actor'];
            isOneToOne: false;
            referencedRelation: 'store_memberships';
            referencedColumns: ['store_id', 'user_id'];
          },
          {
            foreignKeyName: 'orders_store_id_fkey';
            columns: ['store_id'];
            isOneToOne: false;
            referencedRelation: 'stores';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'orders_store_id_register_shift_id_fkey';
            columns: ['store_id', 'register_shift_id'];
            isOneToOne: false;
            referencedRelation: 'register_shifts';
            referencedColumns: ['store_id', 'id'];
          },
          {
            foreignKeyName: 'orders_store_id_register_shift_id_fkey';
            columns: ['store_id', 'register_shift_id'];
            isOneToOne: false;
            referencedRelation: 'register_summary';
            referencedColumns: ['store_id', 'id'];
          },
        ];
      };
      order_item_costs: {
        Row: {
          cogs: number | null;
          order_item_id: string | null;
          store_id: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'order_item_consumptions_store_id_order_item_id_fkey';
            columns: ['store_id', 'order_item_id'];
            isOneToOne: false;
            referencedRelation: 'order_items';
            referencedColumns: ['store_id', 'id'];
          },
        ];
      };
      order_return_availability: {
        Row: {
          available_qty: number | null;
          base_unit_snapshot: string | null;
          item_id: string | null;
          item_name: string | null;
          movement_id: string | null;
          order_id: string | null;
          order_item_id: string | null;
          qty: number | null;
          returned_qty: number | null;
          returned_value: number | null;
          store_id: string | null;
          unit_cost_snapshot: number | null;
          value_snapshot: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'order_item_consumptions_movement_id_fkey';
            columns: ['movement_id'];
            isOneToOne: true;
            referencedRelation: 'inventory_movements';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'order_item_consumptions_store_id_item_id_fkey';
            columns: ['store_id', 'item_id'];
            isOneToOne: false;
            referencedRelation: 'inventory_items';
            referencedColumns: ['store_id', 'id'];
          },
          {
            foreignKeyName: 'order_item_consumptions_store_id_order_item_id_fkey';
            columns: ['store_id', 'order_item_id'];
            isOneToOne: false;
            referencedRelation: 'order_items';
            referencedColumns: ['store_id', 'id'];
          },
        ];
      };
      purchase_balances: {
        Row: {
          actor: string | null;
          created_at: string | null;
          document_no: number | null;
          id: string | null;
          notes: string | null;
          outstanding_minor: number | null;
          paid_minor: number | null;
          posted_at: string | null;
          receipt_date: string | null;
          returned_minor: number | null;
          status: string | null;
          store_id: string | null;
          supplier_credit_minor: number | null;
          supplier_id: string | null;
          supplier_reference: string | null;
          total_minor: number | null;
          version: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'purchases_store_id_actor_fkey';
            columns: ['store_id', 'actor'];
            isOneToOne: false;
            referencedRelation: 'store_memberships';
            referencedColumns: ['store_id', 'user_id'];
          },
          {
            foreignKeyName: 'purchases_store_id_fkey';
            columns: ['store_id'];
            isOneToOne: false;
            referencedRelation: 'stores';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'purchases_store_id_supplier_id_fkey';
            columns: ['store_id', 'supplier_id'];
            isOneToOne: false;
            referencedRelation: 'supplier_balances';
            referencedColumns: ['store_id', 'id'];
          },
          {
            foreignKeyName: 'purchases_store_id_supplier_id_fkey';
            columns: ['store_id', 'supplier_id'];
            isOneToOne: false;
            referencedRelation: 'suppliers';
            referencedColumns: ['store_id', 'id'];
          },
        ];
      };
      recipe_line_costs: {
        Row: {
          base_qty: number | null;
          base_unit_snapshot: string | null;
          conversion_snapshot: number | null;
          cost_known: boolean | null;
          entered_qty: number | null;
          entered_unit: string | null;
          estimated_cost: number | null;
          input_item_id: string | null;
          item_active: boolean | null;
          item_name: string | null;
          on_hand: number | null;
          recipe_id: string | null;
          store_id: string | null;
          unit_cost: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'recipe_items_store_id_input_item_id_fkey';
            columns: ['store_id', 'input_item_id'];
            isOneToOne: false;
            referencedRelation: 'inventory_items';
            referencedColumns: ['store_id', 'id'];
          },
          {
            foreignKeyName: 'recipe_items_store_id_recipe_id_fkey';
            columns: ['store_id', 'recipe_id'];
            isOneToOne: false;
            referencedRelation: 'recipes';
            referencedColumns: ['store_id', 'id'];
          },
        ];
      };
      register_summary: {
        Row: {
          cash_refunds_minor: number | null;
          cash_sales_minor: number | null;
          cashier_id: string | null;
          closed_at: string | null;
          counted_minor: number | null;
          current_expected_minor: number | null;
          difference_minor: number | null;
          discrepancy_note: string | null;
          document_no: number | null;
          expected_minor: number | null;
          gcash_sales_minor: number | null;
          id: string | null;
          opened_at: string | null;
          opening_minor: number | null;
          pay_ins_minor: number | null;
          pay_outs_minor: number | null;
          status: string | null;
          store_id: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'register_shifts_store_id_cashier_id_fkey';
            columns: ['store_id', 'cashier_id'];
            isOneToOne: false;
            referencedRelation: 'store_memberships';
            referencedColumns: ['store_id', 'user_id'];
          },
          {
            foreignKeyName: 'register_shifts_store_id_fkey';
            columns: ['store_id'];
            isOneToOne: false;
            referencedRelation: 'stores';
            referencedColumns: ['id'];
          },
        ];
      };
      supplier_balances: {
        Row: {
          active: boolean | null;
          address: string | null;
          contact: string | null;
          email: string | null;
          id: string | null;
          name: string | null;
          notes: string | null;
          outstanding_minor: number | null;
          phone: string | null;
          store_id: string | null;
          supplier_credit_minor: number | null;
          updated_at: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'suppliers_store_id_fkey';
            columns: ['store_id'];
            isOneToOne: false;
            referencedRelation: 'stores';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Functions: {
      activate_recipe: {
        Args: {
          p_id: string;
          p_key: string;
          p_revision: number;
          p_store_id: string;
        };
        Returns: Json;
      };
      close_shift: {
        Args: {
          p_counted: string;
          p_key: string;
          p_note: string;
          p_shift_id: string;
          p_store_id: string;
        };
        Returns: Json;
      };
      configure_cashier: {
        Args: {
          p_active: boolean;
          p_display_name: string;
          p_reason: string;
          p_store_id: string;
          p_user_id: string;
        };
        Returns: undefined;
      };
      configure_kitchen: {
        Args: {
          p_active: boolean;
          p_display_name: string;
          p_reason: string;
          p_store_id: string;
          p_user_id: string;
        };
        Returns: undefined;
      };
      export_inventory_movements: {
        Args: {
          p_from?: string;
          p_item_id: string;
          p_kind?: string;
          p_store_id: string;
          p_to?: string;
        };
        Returns: Json;
      };
      inventory_list: {
        Args: { p_status?: string; p_store_id: string };
        Returns: {
          active: boolean;
          base_unit: string;
          created_at: string;
          id: string;
          name: string;
          reorder_point: number;
          sku: string;
          store_id: string;
          type: string;
          updated_at: string;
        }[];
        SetofOptions: {
          from: '*';
          to: 'inventory_items';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      item_recipe_usage: {
        Args: { p_item_id: string; p_store_id: string };
        Returns: {
          activated_at: string | null;
          created_at: string;
          id: string;
          kind: string;
          name: string;
          output_item_id: string | null;
          output_unit_snapshot: string;
          revision: number;
          status: string;
          store_id: string;
          target_variant_id: string | null;
          version: number;
          yield_base_qty: number;
        }[];
        SetofOptions: {
          from: '*';
          to: 'recipes';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      kitchen_orders: {
        Args: {
          p_date: string;
          p_page?: number;
          p_page_size?: number;
          p_store_id: string;
        };
        Returns: Json;
      };
      open_shift: {
        Args: { p_key: string; p_opening: string; p_store_id: string };
        Returns: Json;
      };
      pos_catalog: {
        Args: { p_store_id: string };
        Returns: {
          availability: number;
          category_id: string;
          description: string;
          flavor: string;
          image_path: string;
          portion_size: string;
          price_minor: number;
          product_id: string;
          product_name: string;
          recipe_id: string;
          recipe_version: number;
          variant_id: string;
          variant_name: string;
        }[];
      };
      post_checkout: {
        Args: { p_input: Json; p_key: string; p_store_id: string };
        Returns: Json;
      };
      post_expense: {
        Args: {
          p_expense_id: string;
          p_input: Json;
          p_key: string;
          p_store_id: string;
        };
        Returns: Json;
      };
      post_order_refund: {
        Args: {
          p_amount: string;
          p_confirmed: boolean;
          p_key: string;
          p_order_id: string;
          p_reason: string;
          p_shift_id?: string;
          p_store_id: string;
        };
        Returns: Json;
      };
      post_order_stock_return: {
        Args: {
          p_item_id: string;
          p_key: string;
          p_order_item_id: string;
          p_quantity: string;
          p_reason: string;
          p_safe_unopened: boolean;
          p_store_id: string;
        };
        Returns: Json;
      };
      post_production_batch: {
        Args: { p_input: Json; p_key: string; p_store_id: string };
        Returns: Json;
      };
      post_purchase: {
        Args: {
          p_key: string;
          p_method: string;
          p_payment: string;
          p_purchase_id: string;
          p_store_id: string;
          p_version: number;
        };
        Returns: Json;
      };
      post_register_movement: {
        Args: {
          p_amount: string;
          p_key: string;
          p_kind: string;
          p_reason: string;
          p_shift_id: string;
          p_store_id: string;
        };
        Returns: Json;
      };
      post_stock: {
        Args: { p_input: Json; p_key: string; p_store_id: string };
        Returns: Json;
      };
      post_stock_count: {
        Args: {
          p_count_id: string;
          p_key: string;
          p_lines: Json;
          p_store_id: string;
        };
        Returns: Json;
      };
      purchase_list: {
        Args: { p_search?: string; p_store_id: string };
        Returns: {
          actor: string | null;
          created_at: string | null;
          document_no: number | null;
          id: string | null;
          notes: string | null;
          outstanding_minor: number | null;
          paid_minor: number | null;
          posted_at: string | null;
          receipt_date: string | null;
          returned_minor: number | null;
          status: string | null;
          store_id: string | null;
          supplier_credit_minor: number | null;
          supplier_id: string | null;
          supplier_reference: string | null;
          total_minor: number | null;
          version: number | null;
        }[];
        SetofOptions: {
          from: '*';
          to: 'purchase_balances';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      record_supplier_payment: {
        Args: {
          p_input: Json;
          p_key: string;
          p_purchase_id: string;
          p_store_id: string;
        };
        Returns: Json;
      };
      report_data: {
        Args: {
          p_bucket?: string;
          p_export?: boolean;
          p_from: string;
          p_group?: string;
          p_kind: string;
          p_page?: number;
          p_page_size?: number;
          p_store_id: string;
          p_through: string;
        };
        Returns: Json;
      };
      retire_recipe: {
        Args: {
          p_id: string;
          p_key: string;
          p_reason: string;
          p_store_id: string;
        };
        Returns: Json;
      };
      return_purchase: {
        Args: {
          p_item_id: string;
          p_key: string;
          p_purchase_id: string;
          p_quantity: string;
          p_reason: string;
          p_store_id: string;
        };
        Returns: Json;
      };
      reverse_expense: {
        Args: {
          p_confirmed: boolean;
          p_expense_id: string;
          p_key: string;
          p_reason: string;
          p_shift_id?: string;
          p_store_id: string;
        };
        Returns: Json;
      };
      reverse_purchase: {
        Args: {
          p_key: string;
          p_purchase_id: string;
          p_reason: string;
          p_store_id: string;
        };
        Returns: Json;
      };
      save_business_settings: {
        Args: {
          p_input: Json;
          p_key: string;
          p_store_id: string;
          p_version: number;
        };
        Returns: Json;
      };
      save_category: {
        Args: {
          p_id: string;
          p_input: Json;
          p_key: string;
          p_store_id: string;
          p_version: number;
        };
        Returns: Json;
      };
      save_expense_category: {
        Args: {
          p_id: string;
          p_input: Json;
          p_key: string;
          p_store_id: string;
          p_version: number;
        };
        Returns: Json;
      };
      save_inventory_item: {
        Args: { p_input: Json; p_item_id: string; p_store_id: string };
        Returns: string;
      };
      save_product: {
        Args: {
          p_id: string;
          p_input: Json;
          p_key: string;
          p_store_id: string;
          p_version: number;
        };
        Returns: Json;
      };
      save_purchase: {
        Args: {
          p_input: Json;
          p_purchase_id: string;
          p_store_id: string;
          p_version: number;
        };
        Returns: string;
      };
      save_recipe: {
        Args: {
          p_id: string;
          p_input: Json;
          p_key: string;
          p_revision: number;
          p_store_id: string;
        };
        Returns: Json;
      };
      save_supplier: {
        Args: { p_input: Json; p_store_id: string; p_supplier_id: string };
        Returns: string;
      };
      save_variant: {
        Args: {
          p_id: string;
          p_input: Json;
          p_key: string;
          p_store_id: string;
          p_version: number;
        };
        Returns: Json;
      };
      start_stock_count: {
        Args: {
          p_count_id: string;
          p_item_ids: string[];
          p_reason: string;
          p_store_id: string;
        };
        Returns: string;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  'public'
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] &
        DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] &
        DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema['CompositeTypes']
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
