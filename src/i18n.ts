/* ============================================================
   Interface language (English / Simplified Chinese)
   ============================================================ */
import type { Language, LanguageMode } from '../electron/shared/models';

export const LANGUAGE_STORAGE_KEY = 'gitglance.language';

type PatternRule = readonly [RegExp, (match: RegExpMatchArray) => string];
interface TextRecord { source: string; translated: string; }
interface AttrRecord { source: string; translated: string; }

let currentLanguage: Language = 'en';
let observer: MutationObserver | null = null;

const ZH: Record<string, string> = {
  "Projects": "项目",
  "Hide projects": "隐藏项目",
  "Show projects": "显示项目",
  "Settings": "设置",
  "Git identity, defaults & signing": "Git 身份、默认值与签名",
  "Fetch": "获取",
  "Pull": "拉取",
  "Push": "推送",
  "Working tree": "工作区",
  "Uncommitted changes": "未提交的更改",
  "Show the uncommitted working tree changes": "显示未提交的工作区更改",
  "Chat": "对话",
  "File tree": "文件树",
  "History": "历史",
  "Beta": "测试版",
  "Local": "本地",
  "Ready": "就绪",
  "I can see": "我能看到",
  "Summarize my changes": "总结我的更改",
  "Review staged changes": "审阅已暂存的更改",
  "Review my current changes": "审阅当前更改",
  "Review anyway": "仍然审阅",
  "Summarize changes": "总结更改",
  "Review staged": "审阅已暂存",
  "Draft commit": "起草提交",
  "Draft a commit message": "起草提交信息",
  "send": "发送",
  "newline": "换行",
  "AI can make mistakes": "AI 可能会出错",
  "Changed File Tree": "更改文件树",
  "Open Folder": "打开文件夹",
  "Discard": "丢弃更改",
  "Ignore": "忽略",
  "Switch to the working tree to change files": "切换到工作区后才能更改文件",
  "Ignore file": "忽略文件",
  "Pattern to add to .gitignore": "添加到 .gitignore 的模式",
  "Add to .gitignore": "添加到 .gitignore",
  "Ignore only this file": "仅忽略此文件",
  "Patterns are appended to the .gitignore file at the repository root. Tracked files keep their changes; use Discard to revert them.": "模式会追加到仓库根目录的 .gitignore 文件。已跟踪文件仍会保留更改；请使用“丢弃更改”还原。",
  "File history": "文件历史",
  "Commits that changed this file": "修改过此文件的提交",
  "File content": "文件内容",
  "Full": "完整",
  "Loading commits…": "正在加载提交…",
  "No commits touch this file yet.": "还没有提交修改过此文件。",
  "Select a commit": "选择提交",
  "Pick a commit on the left to see how this file changed, or switch to Full to read it at that commit.": "在左侧选择提交以查看此文件的更改，或切换到“完整”阅读该提交中的文件内容。",
  "This commit did not change the text of this file relative to its parent.": "此提交没有改变该文件相对于父提交的文本。",
  "Could not load the diff": "无法加载差异",
  "Hide preview": "隐藏预览",
  "Push to": "推送到",
  "New Branch": "新建分支",
  "New Tag": "新建标签",
  "Cherry Pick Commit": "拣选提交",
  "Revert Commit": "还原提交",
  "Merge in progress": "正在合并",
  "Resolve the conflicted files, stage them, then commit to finish the merge.": "解决冲突文件、暂存它们，然后提交以完成合并。",
  "All conflicts are staged. Commit to finish the merge.": "所有冲突均已暂存。提交以完成合并。",
  "Open File tree": "打开文件树",
  "Abort merge": "中止合并",
  "Merge aborted": "已中止合并",
  "Switch to a branch to merge": "请切换到分支后再合并",
  "Squash into parent": "压缩到父提交",
  "Copy Commit SHA": "复制提交 SHA",
  "Branch name": "分支名称",
  "Tag name": "标签名称",
  "Create branch": "创建分支",
  "Create tag": "创建标签",
  "Reset branch": "重置分支",
  "Reset type": "重置类型",
  "Move the current branch to this commit": "将当前分支移动到此提交",
  "Soft": "软重置",
  "Mixed": "混合重置",
  "Hard": "硬重置",
  "Move HEAD only; keep the index and working tree.": "仅移动 HEAD；保留索引和工作区。",
  "Move HEAD and reset the index; keep the working tree.": "移动 HEAD 并重置索引；保留工作区。",
  "Move HEAD and discard the index and working tree changes.": "移动 HEAD 并丢弃索引和工作区更改。",
  "Enter a branch name": "请输入分支名称",
  "Enter a tag name": "请输入标签名称",
  "That tag name is not valid": "该标签名称无效",
  "Worktree": "工作区",
  "Staged": "已暂存",
  "Changes": "更改",
  "Stage all": "全部暂存",
  "Unstage all": "全部取消暂存",
  "Preview": "预览",
  "current contents": "当前内容",
  "compared to index": "与索引比较",
  "compared to HEAD": "与 HEAD 比较",
  "Repository": "仓库",
  "Commit": "提交",
  "Hash": "哈希",
  "When": "时间",
  "merge": "合并",
  "Clean": "干净",
  "staged": "已暂存",
  "unstaged": "未暂存",
  "No commits yet": "暂无提交",
  "Working tree clean": "工作区干净",
  "No upstream configured": "未配置上游",
  "up to date": "已同步",
  "thinking…": "思考中…",
  "No files": "暂无文件",
  "No changes": "暂无更改",
  "Nothing staged": "暂无可提交内容",
  "Nothing to push — you're up to date": "没有可推送的内容 — 已是最新",
  "Stage at least one file before committing": "提交前请至少暂存一个文件",
  "Add a commit message first": "请先填写提交信息",
  "That file is no longer part of the working tree": "该文件已不在工作区中",
  "Repository picker is available in the GitGlance desktop app": "仓库选择器仅在 GitGlance 桌面应用中可用",
  "A Git author name is required": "需要 Git 作者姓名",
  "Enter a valid commit email": "请输入有效的提交邮箱",
  "Git settings saved to ~/.gitconfig": "Git 设置已保存到 ~/.gitconfig",
  "The state/verifier handoff is the risky part — make sure concurrent tabs can’t overwrite each other.": "state/verifier 的交接是风险点 — 确保并发标签页不会互相覆盖。",
  "New session store; confirm the TTL and refresh window line up with the API contract.": "新的会话存储；确认 TTL 和刷新窗口与 API 约定一致。",
  "Button structure changed; double-check focus order and provider labels.": "按钮结构已更改；请复核焦点顺序和提供商标签。",
  "Token-only change; verify contrast on raised surfaces.": "仅涉及 token 的更改；请验证浮层上的对比度。",
  "Query options changed; make sure the loading skeleton is still announced.": "查询选项已更改；确保加载骨架屏仍可被辅助技术识别。",
  "New file — check there’s test coverage before merging.": "新文件 — 合并前请确认有测试覆盖。",
  "Small change; the diff looks consistent with the surrounding code.": "较小的更改；diff 与周边代码风格一致。",
  "Your working tree is clean, but I can still help with history or commit messages.": "工作区是干净的，但我仍可以帮你查看历史或起草提交信息。",
  "Ask me to summarize the worktree, review a file, or draft a commit message.": "可以让我总结工作区、审阅文件或起草提交信息。",
  "Select a file": "选择文件",
  "Choose any file in the repository tree to preview its contents.": "在仓库树中选择任意文件以预览其内容。",
  "Preview not available": "无法预览",
  "Copy path": "复制路径",
  "Open folder": "打开文件夹",
  "Open terminal": "打开终端",
  "Project actions": "项目操作",
  "Opened project folder": "已打开项目文件夹",
  "Opened terminal at the project path": "已在项目路径打开终端",
  "Copy target path": "复制目标路径",
  "symlink": "符号链接",
  "Symlink": "符号链接",
  "tracked symbolic link": "已跟踪的符号链接",
  "target": "目标",
  "This is a symbolic link tracked by Git. Preview follows regular files only.": "这是 Git 跟踪的符号链接。预览仅适用于普通文件。",
  "Git config": "Git 配置",
  "Git ignore": "Git 忽略",
  "Go module": "Go 模块",
  "Go checksum": "Go 校验和",
  "Text": "文本",
  "commit message": "提交信息",
  "Copy": "复制",
  "Git defaults and app preferences for all of your workspaces": "适用于所有工作区的 Git 默认值与应用偏好",
  "Appearance": "外观",
  "Choose a theme, or let GitGlance follow your system appearance.": "选择主题，或让 GitGlance 跟随系统外观。",
  "Theme": "主题",
  "Zoom": "缩放",
  "Light": "浅色",
  "Dark": "深色",
  "Follow system": "跟随系统",
  "Applied immediately and saved to app preferences.": "立即生效并保存到应用偏好。",
  "Language": "语言",
  "Choose the interface language. Repository content and code stay unchanged.": "选择界面语言。仓库内容和代码保持不变。",
  "Interface language": "界面语言",
  "Applies immediately across the interface.": "立即应用到整个界面。",
  "LLM provider": "LLM 提供商",
  "The model endpoint used by the Pi chat agent. Stored in app preferences, not in": "Pi 对话智能体使用的模型端点。保存在应用偏好中，而非",
  "Provider ID": "提供商 ID",
  "Model ID": "模型 ID",
  "API": "API",
  "Base URL": "基础 URL",
  "API key": "API 密钥",
  "OpenAI Chat Completions": "OpenAI Chat Completions",
  "OpenAI Responses": "OpenAI Responses",
  "Anthropic Messages": "Anthropic Messages",
  "Google Generative AI": "Google Generative AI",
  "Google Vertex": "Google Vertex",
  "Written to GitGlance’s own Pi config. Leave blank for endpoints that don’t require a key, such as a local Ollama server.": "写入 GitGlance 自己的 Pi 配置。若端点不需要密钥（例如本地 Ollama 服务），请留空。",
  "Prompts": "提示词",
  "Shape the Pi agent’s instructions and add one-click prompts to the chat composer.": "塑造 Pi 智能体的指令，并为对话编辑器添加一键提示词。",
  "System prompt": "系统提示词",
  "Extra instructions for the Pi agent…": "给 Pi 智能体的额外指令…",
  "Appended to GitGlance’s built-in assistant prompt. New messages use it immediately.": "追加到 GitGlance 内置助手提示词之后。新消息会立即使用它。",
  "Custom user prompts": "自定义用户提示词",
  "Ask the Pi agent to…": "让 Pi 智能体…",
  "Add prompt": "添加提示词",
  "Remove prompt": "移除提示词",
  "No custom prompts yet.": "还没有自定义提示词。",
  "Short title": "简短标题",
  "Each prompt has a short title for its chip above the chat input; clicking sends the full prompt to the Pi agent.": "每条提示词含一个简短标题，显示为对话输入框上方的快捷提示词；点击即可发送完整提示词给 Pi 智能体。",
  "Custom prompt 1": "自定义提示词 1",
  "About GitGlance": "关于 GitGlance",
  "A local Git client with Pi AI chat and rich file previews": "带 Pi AI 对话和丰富文件预览的本地 Git 客户端",
  "Close about dialog": "关闭关于对话框",
  "Open source, local-first, and built for the way you already work with Git.": "开源、本地优先，贴合你现有的 Git 工作方式。",
  "Review changes, stage and commit, browse branches, tags, stashes, worktrees, LFS files, and submodules, then chat with the Pi agent — all in one window.": "审阅更改、暂存与提交，浏览分支、标签、贮藏、工作树、LFS 文件和子模块，并与 Pi 智能体对话——尽在一个窗口。",
  "Version": "版本",
  "License": "许可证",
  "Runtime": "运行时",
  "AI assistant": "AI 助手",
  "Pi agent with your own model endpoint": "Pi 智能体，使用你自己的模型端点",
  "Links": "链接",
  "Source code and release downloads.": "源代码与发行版本下载。",
  "Releases": "发行版本",
  "MIT License": "MIT 许可证",
  "Git operations and previews stay on this machine. Chat prompts go to the model endpoint you configure in Settings.": "Git 操作和预览都留在本机。对话提示词会发送到你在设置中配置的模型端点。",
  "Identity": "身份",
  "The name and email attached to every commit you create.": "附加到每个新提交的姓名和邮箱。",
  "Full name": "姓名",
  "Email": "邮箱",
  "Git defaults": "Git 默认值",
  "Applied to new repositories and pull operations in this workspace.": "应用于此工作区的新仓库和拉取操作。",
  "Default branch": "默认分支",
  "Editor": "编辑器",
  "When pulling": "拉取时",
  "Merge": "合并",
  "Rebase": "变基",
  "Fast-forward only": "仅快进",
  "Maps to": "映射到",
  "and": "和",
  "in your Git config.": "（位于 Git 配置中）。",
  "Auto-fetch remotes": "自动获取远程",
  "Off": "关闭",
  "Every 5 minutes": "每 5 分钟",
  "Every 15 minutes": "每 15 分钟",
  "Every 30 minutes": "每 30 分钟",
  "Every hour": "每小时",
  "Commit signing": "提交签名",
  "Verify authorship with a GPG key when creating commits.": "创建提交时使用 GPG 密钥验证作者身份。",
  "Sign commits with GPG": "使用 GPG 签名提交",
  "Adds a verified signature to every new commit.": "为每个新提交添加已验证的签名。",
  "GPG key ID": "GPG 密钥 ID",
  "Stored as": "存储为",
  "for this workspace.": "（用于此工作区）。",
  "Behavior": "行为",
  "Small defaults that keep repositories tidy while you work.": "保持仓库整洁的小默认设置。",
  "Prune stale remote branches": "清理过时的远程分支",
  "Remove remote-tracking refs that no longer exist on origin.": "移除 origin 上已不存在的远程跟踪引用。",
  "Fetch all remotes on open": "启动时获取所有远程",
  "Refresh every project as soon as GitGlance launches.": "GitGlance 启动后立即刷新所有项目。",
  "Auto-stage deleted files": "自动暂存已删除文件",
  "Stage removals automatically when files disappear from disk.": "文件从磁盘消失时自动暂存删除操作。",
  "Cancel": "取消",
  "Close": "关闭",
  "Save changes": "保存更改",
  "No repositories": "暂无仓库",
  "Open a local Git worktree to get started.": "打开本地 Git 工作区以开始。",
  "Remove project": "移除项目",
  "Open repository": "打开仓库",
  "Modified": "已修改",
  "Added": "已添加",
  "Deleted": "已删除",
  "Renamed": "已重命名",
  "Changed": "已更改",
  "Conflicted": "冲突",
  "new file": "新文件",
  "deleted": "已删除",
  "modified": "已修改",
  "unified": "统一",
  "End of file": "文件结束",
  "Applied immediately across the app.": "立即应用到整个应用。",
  "Fetch every remote": "获取所有远程",
  "Update all configured remotes instead of only the upstream remote.": "更新所有已配置的远程，而不只是上游远程。",
  "Choose the interface language. Repository content and code stay the same.": "选择界面语言。仓库内容和代码保持不变。",
  "Remote": "远程",
  "no upstream": "无上游",
  "No remote configured": "未配置远程",
  "Refresh repository": "刷新仓库",
  "Fetch all remotes": "获取所有远程",
  "Pull from upstream": "从上游拉取",
  "Push to upstream": "推送到上游",
  "Committing…": "正在提交…",
  "No repository": "无仓库",
  "No branch": "无分支",
  "no branch": "无分支",
  "Refresh": "刷新",
  "Try again": "重试",
  "Retry": "重试",
  "Loading older commits…": "正在加载更早的提交…",
  "Load older commits": "加载更早的提交",
  "Search branch/tag/SHA/author": "搜索分支/标签/SHA/作者",
  "Search history by branch, tag, SHA, or author": "按分支、标签、哈希或作者搜索历史",
  "Clear history search": "清除历史搜索",
  "Could not load older commits.": "无法加载更早的提交。",
  "Developer": "开发者",
  "No projects found": "未找到项目",
  "No matching files": "没有匹配的文件",
  "Clear filter": "清除筛选",
  "Clear search": "清除搜索",
  "Worktrees": "工作树",
  "Loading worktrees…": "正在加载工作树…",
  "Worktrees could not be loaded": "无法加载工作树",
  "Worktrees unavailable": "工作树不可用",
  "No linked worktrees": "暂无链接工作树",
  "This repository only has its main working tree. Add one with git worktree add, then refresh.": "此仓库只有主工作树。使用 git worktree add 添加一个，然后刷新。",
  "No matching worktrees": "没有匹配的工作树",
  "Worktree path copied to clipboard": "工作树路径已复制到剪贴板",
  "Open in GitGlance": "在 GitGlance 中打开",
  "Already open": "已打开",
  "Reveal in Finder": "在访达中显示",
  "Copy worktree path": "复制工作树路径",
  "Copy commit SHA": "复制提交 SHA",
  "Detached HEAD": "分离的 HEAD",
  "Locked worktree": "已锁定的工作树",
  "Prunable worktree": "可清理的工作树",
  "current": "当前",
  "main worktree": "主工作树",
  "locked": "已锁定",
  "prunable": "可清理",
  "bare": "裸仓库",
  "detached": "分离 HEAD",
  "That worktree no longer exists": "该工作树已不存在",
  "This worktree is prunable and cannot be opened": "此工作树已标记为可清理，无法打开",
  "Remotes": "远程",
  "Loading remotes…": "正在加载远程…",
  "Remotes could not be loaded": "无法加载远程",
  "Remotes unavailable": "远程不可用",
  "No remotes configured": "未配置远程",
  "Remotes are loading…": "正在加载远程…",
  "Push tag": "推送标签",
  "Remove tag": "删除标签",
  "Remove": "删除",
  "Removing…": "正在删除…",
  "Choose which remotes to push this tag to. All are selected by default.": "选择要将此标签推送到的远程。默认选中所有远程。",
  "Choose which remotes to delete this tag from. All are selected by default. The local tag is removed too.": "选择要从哪些远程删除此标签。默认选中所有远程，本地标签也会被删除。",
  "This repository has no remotes yet. Add one to fetch, pull, and push.": "此仓库尚未配置远程。添加一个远程以进行获取、拉取和推送。",
  "Add remote": "添加远程",
  "New": "新建",
  "Connect this repository to another copy on a server or on disk.": "将此仓库连接到服务器或磁盘上的另一个副本。",
  "Name": "名称",
  "Remote name": "远程名称",
  "Remote URL": "远程 URL",
  "The short name used by fetch, pull and push — for example origin or upstream.": "获取、拉取和推送时使用的短名称，例如 origin 或 upstream。",
  "HTTPS, SSH or a local path. Used for both fetch and push.": "HTTPS、SSH 或本地路径。同时用于获取和推送。",
  "Adding…": "正在添加…",
  "Enter a remote name": "请输入远程名称",
  "Enter a remote URL": "请输入远程 URL",
  "No matching remotes": "没有匹配的远程",
  "Remote URL copied to clipboard": "远程 URL 已复制到剪贴板",
  "Copy remote URL": "复制远程 URL",
  "Open remote URL": "打开远程 URL",
  "Fetching…": "正在获取…",
  "Pulling…": "正在拉取…",
  "Pushing…": "正在推送…",
  "fetch": "获取",
  "push": "推送",
  "Unknown remote": "未知远程",
  "Branches": "分支",
  "Loading branches…": "正在加载分支…",
  "Branches could not be loaded": "无法加载分支",
  "Branches unavailable": "分支不可用",
  "No branches yet": "暂无分支",
  "Make a commit to create the first branch.": "提交一次即可创建第一个分支。",
  "No matching branches": "没有匹配的分支",
  "Checkout": "切换",
  "Checking out…": "正在切换…",
  "Checkout branch": "切换分支",
  "Copy branch name": "复制分支名称",
  "Branch name copied to clipboard": "分支名称已复制到剪贴板",
  "Unknown branch": "未知分支",
  "remote": "远程",
  "gone": "已删除",
  "Upstream gone": "上游已删除",
  "Push branch": "推送分支",
  "Remove branch": "删除分支",
  "Remote-tracking branch": "远程跟踪分支",
  "Remote-tracking branches can't be removed": "无法删除远程跟踪分支",
  "Cannot remove the checked-out branch": "无法删除已检出的分支",
  "Choose which remotes to push this branch to. All are selected by default.": "选择要将此分支推送到的远程。默认选中所有远程。",
  "Switch or create branches": "切换或创建分支",
  "Close branches": "关闭分支",
  "New branch name": "新分支名称",
  "Switch branches or start a new one from any branch": "切换分支，或从任意分支创建新分支",
  "Filter branches…": "筛选分支…",
  "Filter branches": "筛选分支",
  "New branch from": "新建分支基于",
  "Create & switch": "创建并切换",
  "Current": "当前",
  "Switch": "切换",
  "Stash current changes": "贮藏当前更改",
  "Working tree is clean": "工作区干净",
  "Working tree is clean — nothing to stash": "工作区干净 — 没有可贮藏的更改",
  "Select a branch to start from.": "请选择起始分支。",
  "The new branch starts at the selected branch and is checked out immediately.": "新分支将从所选分支开始，并立即检出。",
  "Tags": "标签",
  "Loading tags…": "正在加载标签…",
  "Tags could not be loaded": "无法加载标签",
  "Tags unavailable": "标签不可用",
  "No tags yet": "暂无标签",
  "Create a tag with git tag NAME and it will appear here.": "使用 git tag NAME 创建标签，它将显示在这里。",
  "No matching tags": "没有匹配的标签",
  "Checkout tag": "检出标签",
  "Tag does not point to a commit": "标签未指向提交",
  "Copy tag name": "复制标签名称",
  "Tag name copied to clipboard": "标签名称已复制到剪贴板",
  "Unknown tag": "未知标签",
  "Only tags that point to commits can be checked out": "只有指向提交的标签才能检出",
  "annotated": "附注",
  "lightweight": "轻量",
  "tagged by": "标记者",
  "Stash": "贮藏",
  "Stashes": "贮藏",
  "Loading stashes…": "正在加载贮藏…",
  "Stashes could not be loaded": "无法加载贮藏",
  "Stashes unavailable": "贮藏不可用",
  "No stashes yet": "暂无贮藏",
  "Run git stash to save work in progress; it will appear here.": "运行 git stash 保存进行中的工作，它将显示在这里。",
  "No matching stashes": "没有匹配的贮藏",
  "Apply": "应用",
  "Pop": "弹出",
  "Drop": "删除",
  "Apply stash": "应用贮藏",
  "Pop stash": "弹出贮藏",
  "Drop stash": "删除贮藏",
  "Copy stash reference": "复制贮藏引用",
  "Stash reference copied to clipboard": "贮藏引用已复制到剪贴板",
  "Unknown stash": "未知贮藏",
  "Unknown stash action": "未知贮藏操作",
  "base": "基线",
  "LFS": "LFS",
  "LFS files": "LFS 文件",
  "Large files": "大文件",
  "Loading LFS files…": "正在加载 LFS 文件…",
  "LFS files could not be loaded": "无法加载 LFS 文件",
  "LFS files unavailable": "LFS 文件不可用",
  "No LFS files": "暂无 LFS 文件",
  "Track files with Git LFS and they will appear here.": "使用 Git LFS 跟踪文件后，它们将显示在这里。",
  "No large files": "暂无大文件",
  "No matching LFS files": "没有匹配的 LFS 文件",
  "No matching large files": "没有匹配的大文件",
  "pointer": "指针",
  "missing": "缺失",
  "tracked": "已跟踪",
  "untracked": "未跟踪",
  "Last modified": "最后修改",
  "Submodules": "子模块",
  "Loading submodules…": "正在加载子模块…",
  "Submodules could not be loaded": "无法加载子模块",
  "Submodules unavailable": "子模块不可用",
  "No submodules": "暂无子模块",
  "Add a submodule with git submodule add URL PATH.": "使用 git submodule add URL PATH 添加子模块。",
  "No matching submodules": "没有匹配的子模块",
  "uninitialized": "未初始化",
  "dirty": "有改动",
  "Not initialized": "未初始化",
  "Update": "更新",
  "Updating…": "正在更新…",
  "Update submodule": "更新子模块",
  "Copy index SHA": "复制索引 SHA",
  "index": "索引",
  "head": "HEAD",
  "That submodule no longer exists": "该子模块已不存在",
  "Submodule is not initialized": "子模块尚未初始化",
  "Statistics": "统计",
  "Loading statistics…": "正在加载统计…",
  "Statistics could not be loaded": "无法加载统计",
  "Statistics unavailable": "统计不可用",
  "Open this tab to load repository statistics.": "打开此标签页以加载仓库统计。",
  "Download": "下载",
  "Preparing…": "正在准备…",
  "Commits": "提交",
  "Contributors": "贡献者",
  "Tracked files": "已跟踪文件",
  "Tracked size": "已跟踪大小",
  "Languages": "语言",
  "Commit activity": "提交活动",
  "last 12 weeks": "最近 12 周",
  "Unstaged": "未暂存",
  "Lines": "行数",
  "Status": "状态",
  "clean": "干净",
  "uncommitted work": "未提交的工作",
  "Branch": "分支",
  "Upstream": "上游",
  "Ahead / behind": "领先 / 落后",
  "First commit": "首次提交",
  "Last commit": "最近提交",
  "Object store": "对象库",
  "Last fetch": "最近获取",
  "no commits yet": "暂无提交",
  "across the current branch": "当前分支",
  "no stashes": "暂无贮藏",
  "No tracked files": "暂无已跟踪文件",
  "No contributors yet": "暂无贡献者",
  "This repository is empty": "此仓库为空",
  "Add files or make a first commit in your terminal, then refresh.": "在终端中添加文件或创建首次提交，然后刷新。",
  "Open your first repository": "打开你的第一个仓库",
  "GitGlance is a local desktop client. Point it at a folder inside a Git repository to inspect changes, stage files, browse history, and chat with Pi about your work.": "GitGlance 是一款本地桌面客户端。将它指向 Git 仓库中的文件夹，即可检查更改、暂存文件、浏览历史并与 Pi 对话。",
  "This repository could not be opened": "无法打开此仓库",
  "GitGlance could read the workspace list, but this worktree is no longer available or the Git command failed.": "GitGlance 可以读取工作区列表，但此工作区已不可用，或 Git 命令执行失败。",
  "Pick a worktree": "选择工作区",
  "Choose any folder inside a local Git repository.": "选择本地 Git 仓库中的任意文件夹。",
  "Review work": "审阅工作",
  "Stage, commit, compare, and preview every file.": "暂存、提交、比较并预览每个文件。",
  "Ask Pi": "询问 Pi",
  "Chat with the Pi agent using your real repository context.": "使用真实仓库上下文与 Pi 智能体对话。",
  "Pi agent:": "Pi 智能体：",
  "not available": "不可用",
  "Could not start GitGlance.": "无法启动 GitGlance。",
  "GitGlance for desktop": "GitGlance 桌面版",
  "Opening your repositories…": "正在打开你的仓库…",
  "This interface is an Electron desktop app.": "此界面是 Electron 桌面应用。",
  "Run": "运行",
  "(or": "（或",
  ") to launch it locally.": "）以在本地启动。",
  "Loading repository…": "正在加载仓库…",
  "Loading diff…": "正在加载差异…",
  "Loading file…": "正在加载文件…",
  "Loading image…": "正在加载图片…",
  "Loading preview…": "正在加载预览…",
  "Loading PDF…": "正在加载 PDF…",
  "Rendering PDF…": "正在渲染 PDF…",
  "Converting document…": "正在转换文档…",
  "LibreOffice is preparing a PDF preview.": "LibreOffice 正在准备 PDF 预览。",
  "Loading pages with PDF.js.": "正在使用 PDF.js 加载页面。",
  "Comparing this file with the index.": "正在将此文件与索引比较。",
  "Select a changed file": "选择已更改的文件",
  "Choose a changed file above to preview its content or diff.": "选择上方的已更改文件以预览其内容或差异。",
  "Back to the working tree changes": "返回工作区更改",
  "Loading changed files…": "正在加载更改文件…",
  "Loading commit…": "正在加载提交…",
  "Could not load this commit": "无法加载此提交",
  "Toggle changed files": "展开或收起更改文件列表",
  "Changed files unavailable": "无法读取更改文件列表",
  "No changed files": "没有更改文件",
  "This commit did not change any files relative to its parent.": "此提交相对其父提交没有更改任何文件。",
  "content at this commit": "此提交时的内容",
  "compared to the parent commit": "与父提交比较",
  "Comparing this file with the parent commit.": "正在将此文件与父提交比较。",
  "Preview unavailable": "预览不可用",
  "The file could not be previewed.": "无法预览此文件。",
  "Open in default app": "在默认应用中打开",
  "Show in folder": "在文件夹中显示",
  "Open file": "打开文件",
  "Open": "打开",
  "Actual size": "实际大小",
  "Fit to panel": "适应面板",
  "Fit width": "适应宽度",
  "Binary changes": "二进制更改",
  "Git can’t show a text diff for this file. Open it in its default application to inspect the change.": "Git 无法为此文件显示文本差异。请在默认应用中打开以查看更改。",
  "binary · no text diff": "二进制 · 无文本差异",
  "No text changes": "无文本更改",
  "There is no textual diff for this file in the selected area.": "所选区域中没有此文件的文本差异。",
  "no changes": "无更改",
  "unavailable": "不可用",
  "from HEAD": "来自 HEAD",
  "binary": "二进制",
  "unknown target": "未知目标",
  "This is a symbolic link tracked by Git. Use the target path below to reveal it.": "这是 Git 跟踪的符号链接。使用下方目标路径在文件夹中显示。",
  "Copy target": "复制目标",
  "No text diff available for this file": "此文件没有可用的文本差异",
  "No tracked changes in this file": "此文件没有已跟踪的更改",
  "File view": "文件视图",
  "Resize repository tree and file preview": "调整仓库树与文件预览大小",
  "Resize history": "调整历史栏大小",
  "Resize changed file tree": "调整更改文件树大小",
  "Resize file preview": "调整文件预览大小",
  "Drag to resize": "拖动调整大小",
  "Open full worktree": "打开完整工作区",
  "Pi offline": "Pi 离线",
  "Pi agent is unavailable. Install pi or set PI_BIN.": "Pi 智能体不可用。请安装 pi 或设置 PI_BIN。",
  "Pi agent is unavailable.": "Pi 智能体不可用。",
  "Stop response": "停止响应",
  "Send message": "发送消息",
  "Repository refreshed": "仓库已刷新",
  "Path copied to clipboard": "路径已复制到剪贴板",
  "Repository path copied to clipboard": "仓库路径已复制到剪贴板",
  "No repository is open": "未打开仓库",
  "Loading…": "正在加载…",
  "Preview · from HEAD": "预览 · 来自 HEAD",
  "truncated": "已截断",
  "Binary": "二进制",
  "Image": "图片",
  "PDF": "PDF",
  "Office": "Office",
  "converted": "已转换",
  "Unknown": "未知",
  "The image could not be decoded.": "无法解码此图片。",
  "No inline preview": "无内嵌预览",
  "This file type isn’t supported by the built-in preview. Open it in its default application instead.": "内置预览不支持此文件类型。请在默认应用中打开。",
  "Fetched": "已获取",
  "Pulled changes": "已拉取更改",
  "Pushed commits": "已推送提交",
  "Your working tree is clean, but I can still help with history, files, or commit messages.": "工作区是干净的，但我仍可以帮你查看历史、文件或提交信息。",
  "Chat with the Pi agent about your worktree, code, or a commit message.": "可以与 Pi 智能体讨论工作区、代码或提交信息。",
  "Using": "正在使用",
  "Stopped.": "已停止。",
  "No response.": "无响应。",
};

const ZH_ATTR: Record<string, string> = {
  "Git identity & settings": "Git 身份与设置",
  "Add repository": "添加仓库",
  "Filter projects": "筛选项目",
  "Clear project filter": "清除项目筛选",
  "Repository views": "仓库视图",
  "Filter files": "筛选文件",
  "Filter files…": "筛选文件…",
  "Filter worktrees": "筛选工作树",
  "Filter worktrees…": "筛选工作树…",
  "Filter remotes": "筛选远程",
  "Filter remotes…": "筛选远程…",
  "Filter branches": "筛选分支",
  "Filter branches…": "筛选分支…",
  "Filter tags": "筛选标签",
  "Filter tags…": "筛选标签…",
  "Filter stashes": "筛选贮藏",
  "Filter stashes…": "筛选贮藏…",
  "Filter LFS and large files": "筛选 LFS 和大文件",
  "Filter LFS and large files…": "筛选 LFS 和大文件…",
  "Filter submodules": "筛选子模块",
  "Filter submodules…": "筛选子模块…",
  "Clear search": "清除搜索",
  "New chat": "新建对话",
  "Start a new chat": "开始新对话",
  "Ask about your changes…": "询问你的更改…",
  "Message GitGlance AI": "给 GitGlance AI 发消息",
  "Send message": "发送消息",
  "Describe your changes…": "描述你的更改…",
  "Commit message": "提交信息",
  "Close settings": "关闭设置",
  "Theme": "主题",
  "Language": "语言",
  "Pull strategy": "拉取策略",
  "Sign commits with GPG": "使用 GPG 签名提交",
  "Prune stale remote branches": "清理过时的远程分支",
  "Fetch all remotes on open": "启动时获取所有远程",
  "Auto-stage deleted files": "自动暂存已删除文件",
  "Copy repository path": "复制仓库路径",
  "Copy file path": "复制文件路径",
  "File view": "文件视图",
  "Open full worktree": "打开完整工作区",
  "Copy commit SHA": "复制提交 SHA",
  "Stage file": "暂存文件",
  "Unstage file": "取消暂存文件",
  "Working tree clean": "工作区干净",
  "No tracked changes in this file": "此文件没有已跟踪的更改",
  "Modified": "已修改",
  "Added": "已添加",
  "Deleted": "已删除",
  "Renamed": "已重命名",
  "Changed": "已更改",
  "Conflicted": "冲突",
  "staged": "已暂存",
  "Refresh repository": "刷新仓库",
  "Fetch all remotes": "获取所有远程",
  "No remote configured": "未配置远程",
  "Pull from upstream": "从上游拉取",
  "No upstream configured": "未配置上游",
  "Push to upstream": "推送到上游",
  "Stop response": "停止响应",
  "No text diff available for this file": "此文件没有可用的文本差异",
};

const ZH_PATTERNS: readonly PatternRule[] = [
  [/^(\d+) projects? · auto-fetch every (\d+) min$/, (m) => `${m[1]} 个项目 · 每 ${m[2]} 分钟自动获取`],
  [/^(\d+) projects? · auto-fetch off$/, (m) => `${m[1]} 个项目 · 自动获取已关闭`],
  [/^(\d+) projects?$/, (m) => `${m[1]} 个项目`],
  [/^(\d+) worktrees? · (.*)$/, (m) => `${m[1]} 个工作树 · ${m[2]}`],
  [/^(\d+) worktrees?$/, (m) => `${m[1]} 个工作树`],
  [/^(\d+) remotes? · (.*)$/, (m) => `${m[1]} 个远程 · ${m[2]}`],
  [/^(\d+) remotes?$/, (m) => `${m[1]} 个远程`],
  [/^(\d+) branch(?:es)? · (.*)$/, (m) => `${m[1]} 个分支 · ${m[2]}`],
  [/^(\d+) branch(?:es)?$/, (m) => `${m[1]} 个分支`],
  [/^(\d+) tags? · (.*)$/, (m) => `${m[1]} 个标签 · ${m[2]}`],
  [/^(\d+) tags?$/, (m) => `${m[1]} 个标签`],
  [/^(\d+) stashes? · (.*)$/, (m) => `${m[1]} 个贮藏 · ${m[2]}`],
  [/^(\d+) stashes?$/, (m) => `${m[1]} 个贮藏`],
  [/^(\d+) stash(?:es)? saved$/, (m) => `${m[1]} 个贮藏已保存`],
  [/^(\d+) LFS files? · (\d+) large files?$/, (m) => `${m[1]} 个 LFS 文件 · ${m[2]} 个大文件`],
  [/^(\d+) LFS files?$/, (m) => `${m[1]} 个 LFS 文件`],
  [/^(\d+) large files?$/, (m) => `${m[1]} 个大文件`],
  [/^No non-LFS files over (.+)\.$/, (m) => `没有超过 ${m[1]} 的非 LFS 文件。`],
  [/^(\d+) submodules? · (.*)$/, (m) => `${m[1]} 个子模块 · ${m[2]}`],
  [/^(\d+) submodules?$/, (m) => `${m[1]} 个子模块`],
  [/^(\d+) commits?$/, (m) => `${m[1]} 个提交`],
  [/^(\d+) matches? · (\d+) of (\d+) commits?$/, (m) => `${m[1]} 个匹配 · ${m[2]} / ${m[3]} 个提交`],
  [/^(\d+) matches? · (\d+) commits?$/, (m) => `${m[1]} 个匹配 · ${m[2]} 个提交`],
  [/^Searched (\d+) of (\d+) commits?$/, (m) => `已搜索 ${m[1]} / ${m[2]} 个提交`],
  [/^No commits match “(.+)”\.$/, (m) => `没有提交匹配“${m[1]}”。`],
  [/^all refs · (\d+) of (\d+) commits?$/, (m) => `所有引用 · ${m[1]} / ${m[2]} 个提交`],
  [/^all refs · (\d+) commits?$/, (m) => `所有引用 · ${m[1]} 个提交`],
  [/^(.+) · (\d+) commits?$/, (m) => `${m[1]} · ${m[2]} 个提交`],
  [/^(\d+) contributors?$/, (m) => `${m[1]} 个贡献者`],
  [/^(\d+) languages?$/, (m) => `${m[1]} 种语言`],
  [/^(\d+) local · (\d+) remote$/, (m) => `${m[1]} 本地 · ${m[2]} 远程`],
  [/^last (.+)$/, (m) => `最近 ${zhRelative(m[1])}`],
  [/^(.+) · updated (.+)$/, (m) => `${m[1]} · 更新于 ${m[2]}`],
  [/^Report saved to (.+)$/, (m) => `报告已保存到 ${m[1]}`],
  [/^Updated (.+)$/, (m) => `已更新 ${m[1]}`],
  [/^Ignore every \.(.+) file in the repository$/, (m) => `忽略仓库中所有 .${m[1]} 文件`],
  [/^Discarded changes in (.+)$/, (m) => `已丢弃 ${m[1]} 的更改`],
  [/^Added (.+) to \.gitignore$/, (m) => `已将 ${m[1]} 添加到 .gitignore`],
  [/^(.+) is already in \.gitignore$/, (m) => `${m[1]} 已在 .gitignore 中`],
  [/^Compared to the parent of ([0-9a-f]+)$/, (m) => `与 ${m[1]} 的父提交比较`],
  [/^Content at ([0-9a-f]+)$/, (m) => `${m[1]} 处的文件内容`],
  [/^Git can’t show a text diff for this file at ([0-9a-f]+)\.$/, (m) => `Git 无法显示此文件在 ${m[1]} 的文本差异。`],
  [/^Added remote (.+)$/, (m) => `已添加远程 ${m[1]}`],
  [/^Merge into (.+)$/, (m) => `合并到 ${m[1]}`],
  [/^Merged (.+) into (.+)$/, (m) => `已将 ${m[1]} 合并到 ${m[2]}`],
  [/^Merge conflicts in (\d+) files? — resolve them and commit, or abort$/, (m) => `合并冲突：${m[1]} 个文件 — 解决并提交，或中止合并`],
  [/^Merge stopped — resolve and commit, or abort$/, () => '合并已停止 — 解决并提交，或中止合并'],
  [/^Checked out tag (.+)$/, (m) => `已检出标签 ${m[1]}`],
  [/^Applied (.+)$/, (m) => `已应用 ${m[1]}`],
  [/^Popped (.+)$/, (m) => `已弹出 ${m[1]}`],
  [/^Dropped (.+)$/, (m) => `已删除 ${m[1]}`],
  [/^(\d+) files? changed$/, (m) => `${m[1]} 个文件已更改`],
  [/^Reading the files (.+) changed\.$/, (m) => `正在读取 ${m[1]} 更改的文件。`],
  [/^Commit ([0-9a-f]{4,40})$/, (m) => `提交 ${m[1]}`],
  [/^(.+) · from parent commit$/, (m) => `${m[1]} · 来自父提交`],
  [/^(\d+) changed files?$/, (m) => `${m[1]} 个已更改文件`],
  [/^(\d+) files? · (\d+) links? · (\d+) changed$/, (m) => `${m[1]} 个文件 · ${m[2]} 个链接 · ${m[3]} 个已更改`],
  [/^(\d+) files? · (\d+) changed$/, (m) => `${m[1]} 个文件 · ${m[2]} 个已更改`],
  [/^(\d+) files? · (\d+) links?$/, (m) => `${m[1]} 个文件 · ${m[2]} 个链接`],
  [/^(\d+) files?$/, (m) => `${m[1]} 个文件`],
  [/^(\d+) staged · (\d+) unstaged$/, (m) => `${m[1]} 个已暂存 · ${m[2]} 个未暂存`],
  [/^(\d+) staged$/, (m) => `${m[1]} 个已暂存`],
  [/^(\d+) unstaged$/, (m) => `${m[1]} 个未暂存`],
  [/^(\d+) changed$/, (m) => `${m[1]} 个已更改`],
  [/^(\d+) ahead$/, (m) => `领先 ${m[1]}`],
  [/^(\d+) behind$/, (m) => `落后 ${m[1]}`],
  [/^(\d+) uncommitted files?$/, (m) => `${m[1]} 个未提交文件`],
  [/^(\d+) lines$/, (m) => `${m[1]} 行`],
  [/^(\d+) lines · (.*)$/, (m) => `${m[1]} 行 · ${m[2]}`],
  [/^End of file · (\d+) lines$/, (m) => `文件结束 · ${m[1]} 行`],
  [/^(.+) · (\d+) lines · (.+)$/, (m) => `${m[1]} · ${m[2]} 行 · ${m[3]}`],
  [/^(.+) · (\d+) lines$/, (m) => `${m[1]} · ${m[2]} 行`],
  [/^unified · (new file|deleted|modified)$/, (m) => `统一 · ${{ "new file": "新文件", deleted: "已删除", modified: "已修改" }[m[1]]}`],
  [/^(\d+)m ago$/, (m) => `${m[1]} 分钟前`],
  [/^(\d+)h ago$/, (m) => `${m[1]} 小时前`],
  [/^(\d+)d ago$/, (m) => `${m[1]} 天前`],
  [/^(\d+)mo ago$/, (m) => `${m[1]} 个月前`],
  [/^(\d+)y ago$/, (m) => `${m[1]} 年前`],
  [/^just now$/, () => "刚刚"],
  [/^yesterday$/, () => "昨天"],
  [/^never$/, () => "从未"],
  [/^fetched (.+)$/, (m) => `${zhRelative(m[1])}获取`],
  [/^(.+) · fetched (.+)$/, (m) => `${m[1]} · ${zhRelative(m[2])}获取`],
  [/^Ready · (.*) · (\d+) changes?$/, (m) => `就绪 · ${m[1]} · ${m[2]} 个更改`],
  [/^How can I help with (.*)\?$/, (m) => `我能帮你处理 ${m[1]} 吗？`],
  [/^— (\d+) staged and ready to review\. Ask me to summarize the worktree, review a file, or draft a commit message\.$/, (m) => `— 其中 ${m[1]} 个已暂存，可以审阅。可以让我总结工作区、审阅文件或起草提交信息。`],
  [/^(\d+) staged and ready to review$/, (m) => `${m[1]} 个已暂存，可以审阅`],
  [/^Commit (\d+) files?$/, (m) => `提交 ${m[1]} 个文件`],
  [/^Committed (.+) to (.+)$/, (m) => `已将 ${m[1]} 提交到 ${m[2]}`],
  [/^Pushed tag (.+) to (.+)$/, (m) => `已将标签 ${m[1]} 推送到 ${m[2]}`],
  [/^Could not push tag (.+) to (.+)$/, (m) => `无法将标签 ${m[1]} 推送到 ${m[2]}`],
  [/^Pushed tag (.+), but failed on (.+)$/, (m) => `已推送标签 ${m[1]}，但在 ${m[2]} 上失败`],
  [/^Removed tag (.+)$/, (m) => `已删除标签 ${m[1]}`],
  [/^Removed tag (.+) from (.+)$/, (m) => `已从 ${m[2]} 删除标签 ${m[1]}`],
  [/^Removed tag (.+), but failed on (.+)$/, (m) => `已删除标签 ${m[1]}，但在 ${m[2]} 上失败`],
  [/^Fetched (.+) · (\d+) commits? behind$/, (m) => `已获取 ${m[1]} · 落后 ${m[2]} 个提交`],
  [/^Fetched (.+) · up to date$/, (m) => `已获取 ${m[1]} · 已同步`],
  [/^Already up to date with (.+)$/, (m) => `已与 ${m[1]} 同步`],
  [/^Fast-forwarded (\d+) commits? from (.+)$/, (m) => `已从 ${m[2]} 快进 ${m[1]} 个提交`],
  [/^Pushed (\d+) commits? to (.+)$/, (m) => `已推送 ${m[1]} 个提交到 ${m[2]}`],
  [/^Switched to branch '(.+)'$/, (m) => `已切换到分支 ${m[1]}`],
  [/^Switched to a new branch '(.+)'$/, (m) => `已创建并切换到新分支 ${m[1]}`],
  [/^Switched to (.+)$/, (m) => `已切换到 ${m[1]}`],
  [/^Already on '(.+)'$/, (m) => `已在分支 ${m[1]} 上`],
  [/^Use (.+) as the starting point$/, (m) => `使用 ${m[1]} 作为起始分支`],
  [/^Switch to (.+)$/, (m) => `切换到 ${m[1]}`],
  [/^Created and switched to '(.+)' from '(.+)'$/, (m) => `已从 ${m[2]} 创建并切换到 ${m[1]}`],
  [/^Created and switched to (.+)$/, (m) => `已创建并切换到 ${m[1]}`],
  [/^The new branch starts at '(.+)' and is checked out immediately\.$/, (m) => `新分支将从 ${m[1]} 开始，并立即检出。`],
  [/^Switching reuses the local branch '(.+)', which tracks this remote branch\.$/, (m) => `切换将复用跟踪该远程分支的本地分支 ${m[1]}。`],
  [/^A new branch tracks '(.+)'; switching to it creates a local tracking branch\.$/, (m) => `新分支将跟踪 ${m[1]}；切换时将创建本地跟踪分支。`],
  [/^No branches yet — make a commit first\.$/, () => "暂无分支 — 请先提交一次。"],
  [/^No branches match “(.+)”\.$/, (m) => `没有匹配“${m[1]}”的分支。`],
  [/^Stashed (\d+) files? on (.+)$/, (m) => `已在 ${m[2]} 上贮藏 ${m[1]} 个文件`],
  [/^Stashed working tree changes$/, () => "已贮藏工作区更改"],
  [/^A local branch named '(.+)' already exists$/, (m) => `本地分支 ${m[1]} 已存在`],
  [/^That branch name is not valid$/, () => "该分支名称无效"],
  [/^Create a branch at (.+)$/, (m) => `在 ${m[1]} 创建分支`],
  [/^Create a tag at (.+)$/, (m) => `在 ${m[1]} 创建标签`],
  [/^The branch is created at (.+) and is not checked out\.$/, (m) => `分支将在 ${m[1]} 上创建，但不会检出。`],
  [/^The tag points at (.+)\.$/, (m) => `标签指向 ${m[1]}。`],
  [/^Reset (.+) to here$/, (m) => `将 ${m[1]} 重置到此提交`],
  [/^Created branch '(.+)' at (.+)$/, (m) => `已在 ${m[2]} 创建分支 ${m[1]}`],
  [/^Created tag '(.+)' at (.+)$/, (m) => `已在 ${m[2]} 创建标签 ${m[1]}`],
  [/^A tag named '(.+)' already exists$/, (m) => `标签 ${m[1]} 已存在`],
  [/^Cherry-picked (.+)$/, (m) => `已拣选 ${m[1]}`],
  [/^Reverted (.+)$/, (m) => `已还原 ${m[1]}`],
  [/^Squashed (.+) into its parent$/, (m) => `已将 ${m[1]} 压缩到父提交`],
  [/^Reset (.+) to (.+) \((soft|mixed|hard)\)$/, (m) => `已将 ${m[1]} 重置到 ${m[2]}（${m[3]}）`],
  [/^Reset (.+) to (.+)$/, (m) => `将 ${m[1]} 重置到 ${m[2]}`],
  [/^(\d+) files? changed · (.+)$/, (m) => `${m[1]} 个文件已更改 · ${m[2]}`],
  [/^(.+) is unchanged and its contents aren’t loaded into this prototype\. Use Changes for tracked edits or copy the path below\.$/, (m) => `${m[1]} 未更改，其内容尚未加载到此原型中。使用“更改”查看已跟踪的编辑，或复制下方路径。`],
  [/^(\d+) changes?$/, (m) => `${m[1]} 个更改`],
  [/^Pi offline · (.*) · (\d+) changes?$/, (m) => `Pi 离线 · ${m[1]} · ${m[2]} 个更改`],
  [/^Pi not configured · (.*) · (\d+) changes?$/, (m) => `Pi 未配置 · ${m[1]} · ${m[2]} 个更改`],
  [/^Using (.*)…$/, (m) => `正在使用 ${m[1]}…`],
  [/^— (\d+) staged and ready to review\. Chat with the Pi agent about your worktree, code, or a commit message\.$/, (m) => `— 其中 ${m[1]} 个已暂存，可以审阅。可以与 Pi 智能体讨论工作区、代码或提交信息。`],
  [/^Your working tree is clean, but I can still help with history, files, or commit messages\. Chat with the Pi agent about your worktree, code, or a commit message\.$/, () => "工作区是干净的，但我仍可以帮你查看历史、文件或提交信息。可以与 Pi 智能体讨论工作区、代码或提交信息。"],
  [/^\. Chat with the Pi agent about your worktree, code, or a commit message\.$/, () => "。可以与 Pi 智能体讨论工作区、代码或提交信息。"],
  [/^There are no staged or unstaged files in (.*) right now\.$/, (m) => `当前 ${m[1]} 没有已暂存或未暂存的文件。`],
  [/^Opened (.*)$/, (m) => `已打开 ${m[1]}`],
  [/^(.*) removed from workspace$/, (m) => `已将 ${m[1]} 从工作区移除`],
  [/^Committed (.*) to (.*)$/, (m) => `已将 ${m[1]} 提交到 ${m[2]}`],
  [/^Copied (.*) to clipboard$/, (m) => `已复制 ${m[1]} 到剪贴板`],
  [/^Preview limited to the first (.+) of this (.+) file\.$/, (m) => `预览仅显示此 ${m[2]} 文件的前 ${m[1]}。`],
  [/^Page (\d+)$/, (m) => `第 ${m[1]} 页`],
  [/^Page (\d+) failed$/, (m) => `第 ${m[1]} 页加载失败`],
  [/^Page (\d+) unavailable$/, (m) => `第 ${m[1]} 页不可用`],
  [/^Showing the first (\d+) of (\d+) pages\. Open the PDF for the rest\.$/, (m) => `仅显示前 ${m[1]} 页，共 ${m[2]} 页。打开 PDF 查看其余内容。`],
  [/^(\d+) pages?$/, (m) => `${m[1]} 页`],
  [/^(\d+) page(?:s)? · (.+) preview$/, (m) => `${m[1]} 页 · ${m[2]} 预览`],
  [/^(.+) · from HEAD$/, (m) => `${m[1]} · 来自 HEAD`],
  [/^(\d+) seconds? ago$/, (m) => `${m[1]} 秒前`],
  [/^(\d+) minutes? ago$/, (m) => `${m[1]} 分钟前`],
  [/^(\d+) hours? ago$/, (m) => `${m[1]} 小时前`],
  [/^(\d+) days? ago$/, (m) => `${m[1]} 天前`],
  [/^(\d+) months? ago$/, (m) => `${m[1]} 个月前`],
  [/^(\d+) years? ago$/, (m) => `${m[1]} 年前`],
  [/^(.+) — click to preview$/, (m) => `${m[1]} — 点击预览`],
  [/^(\d+) weeks? ago$/, (m) => `${m[1]} 周前`],
  [/^([\d,]+) lines$/, (m) => `${m[1]} 行`],
  [/^([\d,]+) lines · (.*)$/, (m) => `${m[1]} 行 · ${m[2]}`],
  [/^(.+) · ([\d,]+) lines · (.+)$/, (m) => `${m[1]} · ${m[2]} 行 · ${m[3]}`],
  [/^End of file · ([\d,]+) lines$/, (m) => `文件结束 · ${m[1]} 行`],
  [/^([\d,]+) pages?$/, (m) => `${m[1]} 页`],
  [/^([\d,]+) page(?:s)? · (.+) preview$/, (m) => `${m[1]} 页 · ${m[2]} 预览`],
  [/^(.+) · truncated$/, (m) => `${m[1]} · 已截断`],
  [/^Nothing matches “(.*)”\.$/, (m) => `没有与“${m[1]}”匹配的内容。`],
  [/^Nothing in the repository matches “(.*)”\.$/, (m) => `仓库中没有与“${m[1]}”匹配的内容。`],
  [/^Nothing matches “(.*)” in this repository\.$/, (m) => `此仓库中没有与“${m[1]}”匹配的内容。`],
  [/^Fetched (.+)$/, (m) => `已获取 ${m[1]}`],
  [/^Pi agent is unavailable\. (.*)$/, (m) => `Pi 智能体不可用。${m[1]}`]

];

const ZH_ATTR_PATTERNS: readonly PatternRule[] = [
  [/^Ask about (.*)…$/, (m) => `询问关于 ${m[1]} 的更改…`],
  [/^Custom prompt (\d+)$/, (m) => `自定义提示词 ${m[1]}`],
  [/^(Stage|Unstage) (.+)$/, (m) => `${m[1] === "Stage" ? "暂存" : "取消暂存"} ${m[2]}`],
  [/^(Modified|Added|Deleted|Renamed|Changed|Conflicted) · staged$/, (m) => `${ZH_ATTR[m[1]]} · 已暂存`],
  [/^(Modified|Added|Deleted|Renamed|Changed|Conflicted) · renamed from (.+)$/, (m) => `${ZH_ATTR[m[1]]} · 原路径 ${m[2]}`],
  [/^(\d+) uncommitted files?$/, (m) => `${m[1]} 个未提交文件`],
  [/^(\d+) changed files? · (\d+) staged$/, (m) => `${m[1]} 个已更改文件 · ${m[2]} 个已暂存`],
  [/^(\d+) changed files?$/, (m) => `${m[1]} 个已更改文件`],
  [/^(\d+) files? · (\d+) links? · (\d+) changed$/, (m) => `${m[1]} 个文件 · ${m[2]} 个链接 · ${m[3]} 个已更改`],
  [/^(\d+) files? · (\d+) changed$/, (m) => `${m[1]} 个文件 · ${m[2]} 个已更改`],
  [/^(\d+) files?$/, (m) => `${m[1]} 个文件`],
  [/^(.*) — click to preview$/, (m) => `${m[1]} — 点击预览`],
  [/^(.*) — click to preview · (Modified|Added|Deleted|Renamed|Changed|Conflicted)( \(staged\))?$/, (m) => `${m[1]} — 点击预览 · ${ZH_ATTR[m[2]]}${m[3] ? "（已暂存）" : ""}`],
  [/^Already pushed to (.+)$/, (m) => `已推送到 ${m[1]}`]
];

const I18N_SKIP_SELECTOR = [
  '.code-line',
  '.diff-line',
  '.diff-hunk',
  '.text-code',
  '.text-gutter',
  '.chat-bubble',
  '.chat-file-ref',
  '.chat-prompt-chip',
  '.wt-name',
  '.wt-path',
  '.wt-branch',
  '.wt-head',
  '.remote-name',
  '.remote-flag',
  '.remote-url-value',
  '.remote-branch',
  '.branch-name',
  '.branch-head',
  '.branch-subject',
  '.branch-author',
  '.branch-pick-name',
  '.branch-pick-subject',
  '.branch-base-name',
  '.tag-name',
  '.tag-head',
  '.tag-subject',
  '.tag-annotation',
  '.tag-author',
  '.tag-tagger',
  '.stash-ref',
  '.stash-file-path',
  '.stash-branch',
  '.stash-message',
  '.stash-head',
  '.stash-base-sha',
  '.stash-base-subject',
  '.lfs-path',
  '.lfs-oid',
  '.sub-path',
  '.sub-url',
  '.sub-head',
  '.sub-subject',
  '.sub-author',
  '.sub-branch',
  '.sub-describe',
  '.stat-value',
  '.contrib-name',
  '.contrib-email',
  '.lang-name',
  '.lang-value',
  '.activity-label',
  '.proj-name',
  '.proj-path',
  '.tree-label',
  '.chat-history-msg',
  '.chat-history-author',
  '.chat-history-hash',
  '.fh-commit-subject',
  '.fh-commit-author',
  '.fh-commit-hash',
  '.fh-foot-path',
  '.ignore-choice-pattern',
  '#ignoreSubtitle',
  '#fileHistorySubtitle',
  '.ext',
  '.ref-pill',
  '.link-target',
  '.link-card h3',
  '.wc-name',
  '.wc-path-text',
  '.branch-pill',
  '.proj-ab',
  '.diff-file',
  '.hash',
  '.status-badge',
  '.diff-add',
  '.diff-del',
  '.avatar',
  '.proj-avatar',
  '.status-dot',
  '.theme-swatch',
  '.g-dot',
  '.image-info',
  'code',
  'pre',
  'script',
  'style',
  'textarea',
  'svg'
].join(',');

const TRANSLATABLE_ATTRIBUTES = ['placeholder', 'title', 'aria-label'] as const;
const textOrigins = new WeakMap<Text, TextRecord>();
const attrOrigins = new WeakMap<Element, Map<string, AttrRecord>>();

export function normalizeLanguage(value: unknown): Language {
  return value === 'zh-CN' ? 'zh-CN' : 'en';
}

/** Coerce a stored preference into English, Simplified Chinese, or follow-system. */
export function normalizeLanguageMode(value: unknown): LanguageMode {
  return value === 'system' || value === 'zh-CN' ? value : 'en';
}

/** Match the interface to the OS locale: any Chinese variant maps to zh-CN, everything else to English. */
export function systemLanguage(): Language {
  const preferred = navigator.languages?.[0] || navigator.language || 'en';
  return String(preferred).toLowerCase().startsWith('zh') ? 'zh-CN' : 'en';
}

export function resolveLanguage(mode: unknown): Language {
  const next = normalizeLanguageMode(mode);
  return next === 'system' ? systemLanguage() : next;
}

export function cachedLanguageMode(): LanguageMode {
  try {
    return normalizeLanguageMode(window.localStorage.getItem(LANGUAGE_STORAGE_KEY));
  } catch {
    return 'en';
  }
}

export function getLanguage(): Language {
  return currentLanguage;
}

export function isChinese(): boolean {
  return currentLanguage === 'zh-CN';
}

/** English/Chinese text for code that generates strings instead of rendering static markup. */
export function t(en: string, zh: string): string {
  return isChinese() ? zh : en;
}

export function setI18nLanguage(language: Language): void {
  currentLanguage = normalizeLanguage(language);
  const root = document.documentElement;
  root.lang = currentLanguage;
  root.dataset.language = currentLanguage;
  translateUI();
}

function zhRelative(text: string): string {
  const value = String(text).trim();
  const short = value.match(/^(\d+)(m|h|d|mo|y) ago$/);
  if (short) {
    const unit = { m: '分钟', h: '小时', d: '天', w: '周', mo: '个月', y: '年' }[short[2] as 'm' | 'h' | 'd' | 'w' | 'mo' | 'y'];
    return `${short[1]} ${unit}前`;
  }
  const long = value.match(/^(\d+)\s+(second|minute|hour|day|week|month|year)s? ago$/i);
  if (long) {
    const unit = {
      second: '秒', minute: '分钟', hour: '小时', day: '天', week: '周', month: '个月', year: '年'
    }[long[2].toLowerCase() as 'second' | 'minute' | 'hour' | 'day' | 'week' | 'month' | 'year'];
    return `${long[1]} ${unit}前`;
  }
  if (value === 'just now') return '刚刚';
  if (value === 'yesterday') return '昨天';
  if (value === 'never') return '从未';
  return value;
}

function translateCore(core: string): string | null {
  const exact = ZH[core];
  if (exact) return exact;
  for (const [pattern, replace] of ZH_PATTERNS) {
    const match = core.match(pattern);
    if (match) return replace(match);
  }
  return null;
}

function translateTextValue(raw: string): string | null {
  const match = /^(\s*)([\s\S]*?)(\s*)$/.exec(raw);
  if (!match) return null;
  const core = match[2];
  if (!core) return null;
  const translated = translateCore(core);
  if (translated == null) return null;
  const leading = /^[（，。；：！？]/.test(translated) ? '' : match[1];
  return leading + translated + match[3];
}

function translateAttributeValue(value: string): string | null {
  const exact = ZH_ATTR[value] || ZH[value];
  if (exact) return exact;
  for (const [pattern, replace] of ZH_ATTR_PATTERNS) {
    const match = value.match(pattern);
    if (match) return replace(match);
  }
  return null;
}

function translateTextNode(node: Text): void {
  const parent = node.parentElement;
  if (!parent || parent.closest(I18N_SKIP_SELECTOR)) return;
  const current = node.nodeValue || '';
  if (!current.trim()) return;
  const record = textOrigins.get(node);

  if (currentLanguage === 'en') {
    if (!record) return;
    if (current === record.translated) {
      node.nodeValue = record.source;
    } else if (current !== record.source) {
      textOrigins.set(node, { source: current, translated: current });
    }
    return;
  }

  const source = record && current === record.translated ? record.source : current;
  const translated = translateTextValue(source);
  if (translated == null || translated === source) {
    if (record) textOrigins.delete(node);
    return;
  }
  textOrigins.set(node, { source, translated });
  if (current !== translated) node.nodeValue = translated;
}

function translateAttribute(el: Element, attr: string): void {
  if (el.closest('pre, code, script, style, svg')) return;
  const current = el.getAttribute(attr);
  if (current == null || !current.trim()) return;
  let records = attrOrigins.get(el);
  if (!records) {
    records = new Map<string, AttrRecord>();
    attrOrigins.set(el, records);
  }
  const record = records.get(attr);

  if (currentLanguage === 'en') {
    if (!record) return;
    if (current === record.translated) {
      el.setAttribute(attr, record.source);
    } else if (current !== record.source) {
      records.set(attr, { source: current, translated: current });
    }
    return;
  }

  const source = record && current === record.translated ? record.source : current;
  const translated = translateAttributeValue(source);
  if (translated == null || translated === source) {
    if (record) records.delete(attr);
    return;
  }
  records.set(attr, { source, translated });
  if (current !== translated) el.setAttribute(attr, translated);
}

function translateAttributes(root: Element | DocumentFragment): void {
  const elements: Element[] = [];
  if (root.nodeType === Node.ELEMENT_NODE) elements.push(root as Element);
  root.querySelectorAll('[placeholder], [title], [aria-label]').forEach((el) => elements.push(el));
  for (const el of elements) {
    for (const attr of TRANSLATABLE_ATTRIBUTES) translateAttribute(el, attr);
  }
}

function translateTree(root: Node): void {
  if (root.nodeType === Node.TEXT_NODE) {
    translateTextNode(root as Text);
    return;
  }
  if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) return;
  const container = root as Element | DocumentFragment;
  translateAttributes(container);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    translateTextNode(node as Text);
    node = walker.nextNode();
  }
}

export function translateUI(): void {
  if (!document.body) return;
  translateTree(document.body);
}

export function startI18nObserver(): void {
  if (observer || !document.body) return;
  observer = new MutationObserver((mutations) => {
    if (currentLanguage !== 'zh-CN') return;
    for (const mutation of mutations) {
      if (mutation.type === 'childList') {
        mutation.addedNodes.forEach((node) => translateTree(node));
      } else if (mutation.type === 'attributes' && mutation.target.nodeType === Node.ELEMENT_NODE) {
        translateAttributes(mutation.target as Element);
      } else if (mutation.type === 'characterData' && mutation.target.nodeType === Node.TEXT_NODE) {
        translateTextNode(mutation.target as Text);
      }
    }
  });
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: [...TRANSLATABLE_ATTRIBUTES],
    characterData: true
  });
}
