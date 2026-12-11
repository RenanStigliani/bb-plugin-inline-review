# Changelog

All notable changes to Inline Review are documented here.

## [Unreleased]

- Keep the selection toolbar in place while the More (⋯) menu is open.
- Reorder selection actions with the same animated drag handles as BB's own settings. The up and down buttons are removed. Keyboard users press Space on a handle and move with the arrow keys.
- Choose an icon for each selection action.
- Put the cursor at the end of prefilled instructions in the feedback editor.
- Add the **Add to feedback** option for custom actions. It saves the instruction as a comment in the feedback draft without opening the editor or sending.
- Replace the built-in Feedback action with **Quote**, a custom action that opens an empty feedback box. Saved settings convert automatically. Instructions are optional for actions that open the feedback box.

## [1.1.0] - 2026-11-02

- Add custom selection actions with editable instructions, drag-and-drop ordering, and main-menu or overflow placement.
- Let custom actions open the feedback editor or send instructions directly to the current agent.
- Position the compact feedback editor near the selected passage and above the side panel.
- Add separate Add and Send Now controls to the editor.
- Simplify the review banner with a clickable header, one Send button, and a comment count on Clear.
- Keep the plugin ID `inline-review-local` separate from the original plugin. Drafts and settings use separate storage.

## [1.0.1] - 2026-09-30

- Support BB 0.44 and later while retaining BB 0.43.1 compatibility.
- Develop against Plugin SDK 0.5.29 while retaining the 0.4.87 runtime API floor.

## [1.0.0] - 2026-09-17

- Annotate native assistant-message selections with comments or removal requests.
- Keep one server-side review draft per thread and deliver it as one compact,
  numbered message.
- Highlight staged comments and removals on uniquely matched response text and
  restore them across navigation.
- Support selections across Markdown block boundaries without changing the
  rendered message DOM.
- Provide a compact mobile editor and a collapsed in-chat review banner with
  Overall feedback.
- Support Return submission for comments and Ctrl+Enter or ⌘+Enter delivery
  from Overall feedback.
- Preserve drafts on delivery failure and confirm before clearing all feedback.
