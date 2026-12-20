export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type TimestampColumns = {
  created_at: string;
  updated_at: string;
};

type TableShape<Row, Insert, Update = Partial<Insert>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      profiles: TableShape<
        { user_id: string; email: string | null; full_name: string; avatar_url: string | null } & TimestampColumns,
        { user_id: string; email?: string | null; full_name?: string; avatar_url?: string | null }
      >;
      organizations: TableShape<
        { id: string; name: string; slug: string; currency: "USD"; created_by: string | null } & TimestampColumns,
        { id?: string; name: string; slug: string; currency?: "USD"; created_by?: string | null }
      >;
      organization_members: TableShape<
        {
          id: string;
          organization_id: string;
          user_id: string;
          role: Database["public"]["Enums"]["organization_role"];
          status: Database["public"]["Enums"]["member_status"];
          invited_at: string | null;
          joined_at: string | null;
        } & TimestampColumns,
        {
          id?: string;
          organization_id: string;
          user_id: string;
          role?: Database["public"]["Enums"]["organization_role"];
          status?: Database["public"]["Enums"]["member_status"];
          invited_at?: string | null;
          joined_at?: string | null;
        }
      >;
      business_records: TableShape<
        {
          id: string;
          organization_id: string;
          slug: string;
          name: string;
          record_type: string;
          status: Database["public"]["Enums"]["business_record_status"];
          amount: number;
          description: string;
          due_date: string | null;
          created_by: string | null;
        } & TimestampColumns,
        {
          id?: string;
          organization_id: string;
          slug: string;
          name: string;
          record_type: string;
          status?: Database["public"]["Enums"]["business_record_status"];
          amount?: number;
          description?: string;
          due_date?: string | null;
          created_by?: string | null;
        }
      >;
      transactions: TableShape<
        {
          id: string;
          organization_id: string;
          business_record_id: string | null;
          type: Database["public"]["Enums"]["finance_transaction_type"];
          category_id: string | null;
          client_id: string | null;
          project_id: string | null;
          invoice_id: string | null;
          external_id: string | null;
          customer_name: string;
          description: string;
          category: string;
          amount: number | null;
          amount_minor: number;
          currency: "USD";
          status: Database["public"]["Enums"]["transaction_status"];
          occurred_at: string;
          occurred_on: string;
          notes: string;
          deleted_at: string | null;
          deleted_by: string | null;
          deletion_reason: string | null;
          change_reason: string | null;
          created_by: string | null;
        } & TimestampColumns,
        {
          id?: string;
          organization_id: string;
          business_record_id?: string | null;
          type?: Database["public"]["Enums"]["finance_transaction_type"];
          category_id?: string | null;
          client_id?: string | null;
          project_id?: string | null;
          invoice_id?: string | null;
          external_id?: string | null;
          customer_name?: string;
          description: string;
          category?: string;
          amount?: number | null;
          amount_minor: number;
          currency?: "USD";
          status?: Database["public"]["Enums"]["transaction_status"];
          occurred_at?: string;
          occurred_on?: string;
          notes?: string;
          deleted_at?: string | null;
          deleted_by?: string | null;
          deletion_reason?: string | null;
          change_reason?: string | null;
          created_by?: string | null;
        }
      >;
      finance_categories: TableShape<
        { id: string; organization_id: string; name: string; type: Database["public"]["Enums"]["finance_transaction_type"]; color: string; created_by: string | null } & TimestampColumns,
        { id?: string; organization_id: string; name: string; type: Database["public"]["Enums"]["finance_transaction_type"]; color?: string; created_by?: string | null }
      >;
      finance_clients: TableShape<
        { id: string; organization_id: string; name: string; billing_email: string | null; phone: string | null; address: string; notes: string; archived_at: string | null; created_by: string | null } & TimestampColumns,
        { id?: string; organization_id: string; name: string; billing_email?: string | null; phone?: string | null; address?: string; notes?: string; archived_at?: string | null; created_by?: string | null }
      >;
      finance_projects: TableShape<
        { id: string; organization_id: string; client_id: string | null; name: string; budget_minor: number; status: Database["public"]["Enums"]["finance_project_status"]; linked_repo_names: string[]; description: string; archived_at: string | null; created_by: string | null } & TimestampColumns,
        { id?: string; organization_id: string; client_id?: string | null; name: string; budget_minor?: number; status?: Database["public"]["Enums"]["finance_project_status"]; linked_repo_names?: string[]; description?: string; archived_at?: string | null; created_by?: string | null }
      >;
      finance_project_members: TableShape<
        { id: string; organization_id: string; project_id: string; user_id: string; created_by: string | null } & TimestampColumns,
        { id?: string; organization_id: string; project_id: string; user_id: string; created_by?: string | null }
      >;
      finance_invoices: TableShape<
        { id: string; organization_id: string; client_id: string; project_id: string | null; invoice_number: string; status: Database["public"]["Enums"]["finance_invoice_status"]; currency: "USD"; issue_date: string; due_date: string; subtotal_minor: number; tax_minor: number; total_minor: number; paid_transaction_id: string | null; notes: string; paid_at: string | null; public_token_hash: string | null; public_token_expires_at: string | null; created_by: string | null } & TimestampColumns,
        { id?: string; organization_id: string; client_id: string; project_id?: string | null; invoice_number: string; status?: Database["public"]["Enums"]["finance_invoice_status"]; currency?: "USD"; issue_date?: string; due_date: string; subtotal_minor?: number; tax_minor?: number; total_minor?: number; paid_transaction_id?: string | null; notes?: string; paid_at?: string | null; public_token_hash?: string | null; public_token_expires_at?: string | null; created_by?: string | null }
      >;
      finance_invoice_items: TableShape<
        { id: string; organization_id: string; invoice_id: string; description: string; quantity: number; unit_amount_minor: number; line_total_minor: number; position: number } & TimestampColumns,
        { id?: string; organization_id: string; invoice_id: string; description: string; quantity?: number; unit_amount_minor: number; position?: number }
      >;
      finance_invoice_emails: TableShape<
        { id: string; organization_id: string; invoice_id: string; recipient: string; subject: string; status: Database["public"]["Enums"]["finance_invoice_email_status"]; provider_message_id: string | null; sent_at: string | null; type: Database["public"]["Enums"]["finance_invoice_email_type"]; error_message: string | null; created_by: string | null } & TimestampColumns,
        { id?: string; organization_id: string; invoice_id: string; recipient: string; subject: string; status: Database["public"]["Enums"]["finance_invoice_email_status"]; provider_message_id?: string | null; sent_at?: string | null; type: Database["public"]["Enums"]["finance_invoice_email_type"]; error_message?: string | null; created_by?: string | null }
      >;
      finance_payroll_entries: TableShape<
        { id: string; organization_id: string; user_id: string; amount_minor: number; currency: "USD"; period_start: string; period_end: string; paid_on: string | null; status: Database["public"]["Enums"]["finance_payroll_status"]; notes: string; created_by: string | null } & TimestampColumns,
        { id?: string; organization_id: string; user_id: string; amount_minor: number; currency?: "USD"; period_start: string; period_end: string; paid_on?: string | null; status?: Database["public"]["Enums"]["finance_payroll_status"]; notes?: string; created_by?: string | null }
      >;
      finance_budgets: TableShape<
        { id: string; organization_id: string; category_id: string | null; name: string; period_start: string; period_end: string; planned_minor: number; currency: "USD"; notes: string; created_by: string | null } & TimestampColumns,
        { id?: string; organization_id: string; category_id?: string | null; name: string; period_start: string; period_end: string; planned_minor: number; currency?: "USD"; notes?: string; created_by?: string | null }
      >;
      finance_recurring_rules: TableShape<
        { id: string; organization_id: string; type: Database["public"]["Enums"]["finance_transaction_type"]; category_id: string | null; client_id: string | null; project_id: string | null; description: string; amount_minor: number; currency: "USD"; cadence: Database["public"]["Enums"]["finance_recurring_cadence"]; next_run_on: string; end_on: string | null; is_active: boolean; created_by: string | null } & TimestampColumns,
        { id?: string; organization_id: string; type: Database["public"]["Enums"]["finance_transaction_type"]; category_id?: string | null; client_id?: string | null; project_id?: string | null; description: string; amount_minor: number; currency?: "USD"; cadence: Database["public"]["Enums"]["finance_recurring_cadence"]; next_run_on: string; end_on?: string | null; is_active?: boolean; created_by?: string | null }
      >;
      notifications: TableShape<
        {
          id: string;
          organization_id: string;
          user_id: string;
          title: string;
          body: string;
          href: string | null;
          read_at: string | null;
        } & TimestampColumns,
        {
          id?: string;
          organization_id: string;
          user_id: string;
          title: string;
          body?: string;
          href?: string | null;
          read_at?: string | null;
        }
      >;
      activity_logs: {
        Row: {
          id: string;
          organization_id: string;
          actor_id: string | null;
          action: string;
          entity_type: string;
          entity_id: string | null;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          actor_id?: string | null;
          action: string;
          entity_type: string;
          entity_id?: string | null;
          metadata?: Json;
          created_at?: string;
        };
        Update: never;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      create_organization_for_current_user: {
        Args: { organization_name: string; organization_slug: string };
        Returns: string;
      };
      is_org_member: { Args: { target_org_id: string }; Returns: boolean };
      has_org_role: {
        Args: {
          target_org_id: string;
          allowed_roles: Database["public"]["Enums"]["organization_role"][];
        };
        Returns: boolean;
      };
      can_manage_org_member: {
        Args: { target_org_id: string; target_user_id: string };
        Returns: boolean;
      };
      can_assign_org_role: {
        Args: {
          target_org_id: string;
          requested_role: Database["public"]["Enums"]["organization_role"];
        };
        Returns: boolean;
      };
      accept_organization_invitations: { Args: Record<string, never>; Returns: number };
      get_analytics_series: {
        Args: { target_org_id: string; start_date: string; end_date: string };
        Returns: {
          month_start: string;
          revenue: number;
          transaction_count: number;
          new_users: number;
          activity_count: number;
        }[];
      };
      get_dashboard_metrics: {
        Args: { target_org_id: string };
        Returns: {
          total_revenue: number;
          active_members: number;
          transaction_total: number;
        }[];
      };
      mark_finance_invoice_paid: {
        Args: { target_invoice_id: string };
        Returns: string;
      };
      save_finance_draft_invoice: {
        Args: {
          target_org_id: string;
          target_invoice_id: string | null;
          target_client_id: string;
          target_project_id: string | null;
          target_invoice_number: string;
          target_issue_date: string;
          target_due_date: string;
          target_tax_minor: number;
          target_notes: string;
          target_items: Json;
        };
        Returns: string;
      };
      get_finance_overview: {
        Args: { target_org_id: string; start_on: string; end_on: string };
        Returns: {
          income_minor: string;
          expense_minor: string;
          outstanding_minor: string;
          overdue_minor: string;
          average_monthly_expense_minor: string;
        }[];
      };
      get_finance_series: {
        Args: { target_org_id: string; start_on: string; end_on: string };
        Returns: {
          period: string;
          income_minor: string;
          expense_minor: string;
          profit_minor: string;
        }[];
      };
      get_project_finance: {
        Args: { target_org_id: string };
        Returns: {
          project_id: string;
          project_name: string;
          income_minor: string;
          expense_minor: string;
          profit_minor: string;
        }[];
      };
      get_finance_revenue_by_client: {
        Args: { target_org_id: string; start_on: string; end_on: string };
        Returns: { client_id: string; client_name: string; income_minor: string }[];
      };
      get_project_finance_range: {
        Args: { target_org_id: string; start_on: string; end_on: string };
        Returns: {
          project_id: string;
          project_name: string;
          income_minor: string;
          expense_minor: string;
          profit_minor: string;
        }[];
      };
      get_finance_budget_actuals: {
        Args: { target_org_id: string };
        Returns: {
          budget_id: string;
          name: string;
          category_name: string | null;
          period_start: string;
          period_end: string;
          planned_minor: string;
          actual_minor: string;
        }[];
      };
      get_finance_available_balance: {
        Args: { target_org_id: string };
        Returns: {
          income_minor: string;
          expense_minor: string;
          budget_remaining_minor: string;
          planned_payroll_minor: string;
          balance_minor: string;
        }[];
      };
    };
    Enums: {
      organization_role: "super_admin" | "admin" | "staff" | "user";
      member_status: "active" | "invited" | "deactivated";
      business_record_status: "open" | "in_progress" | "completed" | "archived";
      transaction_status: "pending" | "completed" | "failed" | "refunded";
      finance_transaction_type: "income" | "expense";
      finance_invoice_status: "draft" | "sent" | "paid" | "overdue" | "void";
      finance_invoice_email_status: "sent" | "failed";
      finance_invoice_email_type: "initial" | "reminder";
      finance_project_status: "planned" | "active" | "on_hold" | "completed" | "cancelled";
      finance_payroll_status: "planned" | "paid" | "void";
      finance_recurring_cadence: "weekly" | "monthly" | "quarterly" | "yearly";
    };
    CompositeTypes: Record<string, never>;
  };
};

export type OrganizationRole = Database["public"]["Enums"]["organization_role"];
