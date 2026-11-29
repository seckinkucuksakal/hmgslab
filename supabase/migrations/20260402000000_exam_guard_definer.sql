-- The admin exam list publishes / unpublishes with a direct update of
-- exams.is_active. The exams_guard_lifecycle trigger then calls helpers in the
-- private schema (publish checks, question snapshots), which the signed-in
-- role cannot reach, so "Yayımla" failed with "permission denied for schema
-- private". (Saving from the exam editor worked: it goes through the
-- security-definer admin_save_exam.)
--
-- Run the guard as its owner like its helpers. Only admins can update exams
-- (RLS "Admins manage exams"), and the guard's own checks are unchanged.
alter function private.guard_exam_lifecycle() security definer;
