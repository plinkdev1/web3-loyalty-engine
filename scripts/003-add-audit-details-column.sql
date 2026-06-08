-- Migration: Add 'details' column to audit_logs table for audit logging
-- This is a safe, non-disruptive migration that:
-- 1. Adds the missing 'details' JSONB column (nullable for backward compatibility)
-- 2. Does NOT modify existing data or structure
-- 3. Does NOT affect RLS policies or RBAC
-- 4. Does NOT affect any other tables or functions

BEGIN;

-- Add details column to audit_logs table if it doesn't exist
ALTER TABLE public.audit_logs
ADD COLUMN IF NOT EXISTS details JSONB DEFAULT NULL;

-- Add comment for documentation
COMMENT ON COLUMN public.audit_logs.details IS 'Structured data about the audit event (JSON format)';

COMMIT;
