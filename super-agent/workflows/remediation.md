# Remediation

## Preconditions

The user has explicitly authorized code changes for the specified remediation scope. An audit report alone is not authorization.

## Procedure

1. Confirm approved findings, scope, acceptance criteria, and dependencies.
2. Inspect current Git state and preserve all existing user changes.
3. Use an isolated branch or worktree when appropriate; do not rewrite history.
4. Implement the smallest safe change and add or update focused tests using the repository's conventions.
5. Run the narrowest relevant checks after each meaningful change; record failures and limitations.
6. Re-audit affected requirements and findings. A file edit alone does not close an issue.
7. Report changed paths, verification evidence, residual risk, and before/after status.

## Safety boundaries

Do not delete user files, run destructive migrations, expose secrets, commit, push, deploy, or change production infrastructure without explicit authorization for that specific action.
