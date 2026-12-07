<#
.SYNOPSIS
    Generates the S2 developer-handoff prototype files in prototype/creation_update_form/
    from S1 runtime sources (views/pim_*.html, pim_new_*.html, css/views/fullview_details.css)
    using the declarative manifest at tools/prototype.manifest.json.

.DESCRIPTION
    - Single Source of Truth: edit S1 HTML and css/views/fullview_details.css, then run this script.
    - Strips all runtime <script> tags and inline DOM event attributes (onclick, onchange, etc.).
    - Injects only the explicitly declared UI-only JS snippets (tools/prototype/scripts/).
    - Parses css/views/fullview_details.css (preserving /* Target: ... */ comments, @media, and @keyframes),
      emits shared Level-0 rules into 0_main_layout.html and 0_form_common.html, and slices only the
      matching scoped rules into each Level-1 and Level-2 file.

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File .\tools\build_prototype.ps1
#>

[CmdletBinding()]
param(
    [string]$ManifestPath = "tools/prototype.manifest.json",
    [switch]$CheckOnly
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

function Resolve-RepoPath {
    param([string]$RelativePath)
    return [System.IO.Path]::GetFullPath((Join-Path $repoRoot $RelativePath))
}

$script:FileCache = @{}
function Read-RepoFile {
    param([string]$RelativePath)
    $full = Resolve-RepoPath $RelativePath
    if (-not $script:FileCache.ContainsKey($full)) {
        if (-not (Test-Path -LiteralPath $full)) {
            throw "Source file not found: $RelativePath ($full)"
        }
        $script:FileCache[$full] = [System.IO.File]::ReadAllText($full, [System.Text.Encoding]::UTF8)
    }
    return $script:FileCache[$full]
}

function Write-RepoFile {
    param([string]$RelativePath, [string]$Content)
    $full = Resolve-RepoPath $RelativePath
    $dir = Split-Path -Parent $full
    if (-not (Test-Path -LiteralPath $dir)) {
        [void](New-Item -ItemType Directory -Path $dir -Force)
    }
    [System.IO.File]::WriteAllText($full, $Content, $utf8NoBom)
}

function Normalize-LineEndings {
    param([string]$Text)
    return ($Text -replace "`r`n", "`n" -replace "`r", "`n") -replace "`n", "`r`n"
}

function Expand-ToLineStart {
    param([string]$Content, [int]$Index)
    $i = $Index
    while ($i -gt 0 -and ($Content[$i - 1] -eq ' ' -or $Content[$i - 1] -eq "`t")) {
        $i--
    }
    if ($i -eq 0 -or $Content[$i - 1] -eq "`n" -or $Content[$i - 1] -eq "`r") {
        return $i
    }
    return $Index
}

function Dedent-Block {
    param([string]$Text)
    $norm = ($Text -replace "`r`n", "`n" -replace "`r", "`n")
    $lines = $norm -split "`n"

    # Trim leading and trailing blank lines
    $start = 0
    while ($start -lt $lines.Length -and $lines[$start].Trim() -eq "") { $start++ }
    $end = $lines.Length - 1
    while ($end -ge $start -and $lines[$end].Trim() -eq "") { $end-- }
    if ($start -gt $end) { return "" }

    $slice = $lines[$start..$end]

    # Compute longest common leading whitespace prefix across non-empty lines
    $commonPrefix = $null
    foreach ($line in $slice) {
        if ($line.Trim() -eq "") { continue }
        $m = [regex]::Match($line, '^[ \t]*')
        $ws = $m.Value
        if ($null -eq $commonPrefix) {
            $commonPrefix = $ws
        } else {
            $maxLen = [Math]::Min($commonPrefix.Length, $ws.Length)
            $k = 0
            while ($k -lt $maxLen -and $commonPrefix[$k] -eq $ws[$k]) { $k++ }
            $commonPrefix = $commonPrefix.Substring(0, $k)
        }
        if ($commonPrefix.Length -eq 0) { break }
    }

    if ($null -ne $commonPrefix -and $commonPrefix.Length -gt 0) {
        $prefixLen = $commonPrefix.Length
        $result = New-Object System.Collections.Generic.List[string]
        foreach ($line in $slice) {
            if ($line.Length -ge $prefixLen -and $line.StartsWith($commonPrefix)) {
                $result.Add($line.Substring($prefixLen).TrimEnd())
            } else {
                $result.Add($line.TrimEnd())
            }
        }
        return ($result -join "`r`n")
    } else {
        $result = New-Object System.Collections.Generic.List[string]
        foreach ($line in $slice) {
            $result.Add($line.TrimEnd())
        }
        return ($result -join "`r`n")
    }
}

function Sanitize-Html {
    param([string]$Html)

    # 1. Strip all <script>...</script> blocks
    $clean = [regex]::Replace($Html, '(?is)<script\b[^>]*>.*?</script>\s*', '')

    # 2. Strip inline DOM event attributes (onclick, onchange, oninput, onblur, etc.)
    $eventPattern = 'on(?:click|change|input|blur|focus|keyup|keydown|keypress|submit|mouseover|mouseout|mousedown|mouseup|mouseenter|mouseleave|dblclick|contextmenu|reset|select|load|error|wheel|scroll|paste|copy|cut)'
    # Event attribute preceded by horizontal whitespace on the same line
    $clean = [regex]::Replace($clean, "(?i)[ \t]+$eventPattern\s*=\s*(?:`"[^`"]*`"|'[^']*')", '')
    # Event attribute at the start of a continuation line
    $clean = [regex]::Replace($clean, "(?i)\r?\n[ \t]*$eventPattern\s*=\s*(?:`"[^`"]*`"|'[^']*')", '')

    # Clean accidental whitespace right before tag close like `<div >`
    $clean = [regex]::Replace($clean, '[ \t]+(/?)>', '$1>')

    return (Dedent-Block $clean)
}

function Extract-BalancedElement {
    param(
        [string]$Content,
        [int]$OpenTagStart,
        [int]$OpenTagEnd,
        [string]$TagName,
        [bool]$InnerOnly
    )

    $escapedTag = [regex]::Escape($TagName)
    $tagRegex = New-Object System.Text.RegularExpressions.Regex(
        "(?i)<(/?)$escapedTag(?=\s|>|/)[^>]*>",
        [System.Text.RegularExpressions.RegexOptions]::Compiled
    )

    $depth = 1
    $pos = $OpenTagEnd
    $closeStart = -1
    $closeEnd = -1

    while ($depth -gt 0) {
        $m = $tagRegex.Match($Content, $pos)
        if (-not $m.Success) {
            throw "Unbalanced <$TagName> element starting at index $OpenTagStart"
        }
        $isClosing = $m.Groups[1].Value -eq "/"
        $isSelfClosing = $m.Value.EndsWith("/>")
        if ($isClosing) {
            $depth--
            if ($depth -eq 0) {
                $closeStart = $m.Index
                $closeEnd = $m.Index + $m.Length
            }
        } elseif (-not $isSelfClosing) {
            $depth++
        }
        $pos = $m.Index + $m.Length
    }

    if ($InnerOnly) {
        return $Content.Substring($OpenTagEnd, $closeStart - $OpenTagEnd)
    } else {
        $lineStart = Expand-ToLineStart -Content $Content -Index $OpenTagStart
        return $Content.Substring($lineStart, $closeEnd - $lineStart)
    }
}

function Extract-Part {
    param([PSCustomObject]$Part)

    $type = $Part.type
    switch ($type) {
        "template" {
            $raw = Read-RepoFile $Part.path
            return (Normalize-LineEndings $raw).TrimEnd("`r", "`n")
        }
        "marker" {
            $content = Read-RepoFile $Part.source
            $startMarker = $Part.start
            $endMarker = $Part.end
            $startIdx = $content.IndexOf($startMarker, [System.StringComparison]::Ordinal)
            if ($startIdx -lt 0) {
                throw "Start marker not found in $($Part.source): $startMarker"
            }
            $searchFrom = $startIdx + $startMarker.Length
            $endIdx = $content.IndexOf($endMarker, $searchFrom, [System.StringComparison]::Ordinal)
            if ($endIdx -lt 0) {
                throw "End marker not found in $($Part.source) after start marker: $endMarker"
            }
            $lineStart = Expand-ToLineStart -Content $content -Index $startIdx
            $extracted = $content.Substring($lineStart, ($endIdx + $endMarker.Length) - $lineStart)
            return (Sanitize-Html $extracted)
        }
        "elementById" {
            $content = Read-RepoFile $Part.source
            $id = [regex]::Escape($Part.id)
            $openRegex = "(?i)<([a-zA-Z][a-zA-Z0-9-]*)\b[^>]*\bid\s*=\s*[`"']$id[`"'][^>]*>"
            $m = [regex]::Match($content, $openRegex)
            if (-not $m.Success) {
                throw "Element with id='$($Part.id)' not found in $($Part.source)"
            }
            $tagName = $m.Groups[1].Value
            $innerOnly = ($Part.PSObject.Properties.Name -contains 'inner') -and ([bool]$Part.inner)
            $extracted = Extract-BalancedElement -Content $content -OpenTagStart $m.Index -OpenTagEnd ($m.Index + $m.Length) -TagName $tagName -InnerOnly $innerOnly
            $sanitized = Sanitize-Html $extracted

            $chunks = New-Object System.Collections.Generic.List[string]
            if (($Part.PSObject.Properties.Name -contains 'commentBefore') -and $Part.commentBefore) {
                $chunks.Add($Part.commentBefore)
            }
            $chunks.Add($sanitized)
            if (($Part.PSObject.Properties.Name -contains 'commentAfter') -and $Part.commentAfter) {
                $chunks.Add($Part.commentAfter)
            }
            return ($chunks -join "`r`n")
        }
        "ulInner" {
            $content = Read-RepoFile $Part.source
            $cls = [regex]::Escape($Part.class)
            $openRegex = "(?i)<ul\b[^>]*\bclass\s*=\s*[`"'][^`"']*$cls[^`"']*[`"'][^>]*>"
            $m = [regex]::Match($content, $openRegex)
            if (-not $m.Success) {
                throw "<ul> with class='$($Part.class)' not found in $($Part.source)"
            }
            $extracted = Extract-BalancedElement -Content $content -OpenTagStart $m.Index -OpenTagEnd ($m.Index + $m.Length) -TagName "ul" -InnerOnly $true
            return (Sanitize-Html $extracted)
        }
        default {
            throw "Unknown part type: $type"
        }
    }
}

# ============================================================================
# CSS Parser for css/views/fullview_details.css
# ============================================================================

function Split-TopLevelCommas {
    param([string]$SelectorText)
    $list = New-Object System.Collections.Generic.List[string]
    $depthParen = 0
    $depthBracket = 0
    $sb = New-Object System.Text.StringBuilder
    for ($i = 0; $i -lt $SelectorText.Length; $i++) {
        $ch = $SelectorText[$i]
        if ($ch -eq '(') { $depthParen++ }
        elseif ($ch -eq ')') { if ($depthParen -gt 0) { $depthParen-- } }
        elseif ($ch -eq '[') { $depthBracket++ }
        elseif ($ch -eq ']') { if ($depthBracket -gt 0) { $depthBracket-- } }
        elseif ($ch -eq ',' -and $depthParen -eq 0 -and $depthBracket -eq 0) {
            $item = $sb.ToString().Trim()
            if ($item -ne "") { $list.Add($item) }
            [void]$sb.Clear()
            continue
        }
        [void]$sb.Append($ch)
    }
    $last = $sb.ToString().Trim()
    if ($last -ne "") { $list.Add($last) }
    return ,$list.ToArray()
}

function Parse-CssFile {
    param([string]$CssText)

    $text = $CssText -replace "`r`n", "`n" -replace "`r", "`n"
    $len = $text.Length
    $pos = 0
    $currentSection = ""
    $pendingComments = New-Object System.Collections.Generic.List[string]
    $rules = New-Object System.Collections.Generic.List[PSCustomObject]
    $keyframes = @{}
    $ruleIndex = 0

    while ($pos -lt $len) {
        # Skip whitespace
        while ($pos -lt $len -and [char]::IsWhiteSpace($text[$pos])) { $pos++ }
        if ($pos -ge $len) { break }

        # Comment block
        if ($pos + 1 -lt $len -and $text[$pos] -eq '/' -and $text[$pos + 1] -eq '*') {
            $endComment = $text.IndexOf("*/", $pos + 2, [System.StringComparison]::Ordinal)
            if ($endComment -lt 0) { throw "Unterminated CSS comment at offset $pos" }
            $commentText = $text.Substring($pos, ($endComment + 2) - $pos)
            $pos = $endComment + 2

            # Detect section banner vs rule comment
            $secMatch = [regex]::Match($commentText, '(?m)^\s*(\d+\.\d+)\s+\S')
            if ($secMatch.Success) {
                $currentSection = $secMatch.Groups[1].Value
                $pendingComments.Clear()
            } elseif ($commentText -match '=====' -or $commentText -match '-----' -or $commentText -match 'FULLVIEW DETAILS') {
                # Major divider banner - do not attach to next rule
                $pendingComments.Clear()
            } else {
                $pendingComments.Add($commentText.Trim())
            }
            continue
        }

        # Read header up to '{' (skipping comments inside header if any)
        $headerStart = $pos
        while ($pos -lt $len -and $text[$pos] -ne '{') {
            if ($pos + 1 -lt $len -and $text[$pos] -eq '/' -and $text[$pos + 1] -eq '*') {
                $ec = $text.IndexOf("*/", $pos + 2, [System.StringComparison]::Ordinal)
                if ($ec -lt 0) { throw "Unterminated comment in selector at $pos" }
                $pos = $ec + 2
                continue
            }
            $pos++
        }
        if ($pos -ge $len) { break }

        $header = $text.Substring($headerStart, $pos - $headerStart).Trim()
        # Capture balanced brace block
        $blockStart = $pos
        $depth = 0
        while ($pos -lt $len) {
            $ch = $text[$pos]
            if ($pos + 1 -lt $len -and $ch -eq '/' -and $text[$pos + 1] -eq '*') {
                $ec = $text.IndexOf("*/", $pos + 2, [System.StringComparison]::Ordinal)
                if ($ec -lt 0) { throw "Unterminated comment inside CSS block at $pos" }
                $pos = $ec + 2
                continue
            }
            if ($ch -eq '{') { $depth++ }
            elseif ($ch -eq '}') {
                $depth--
                if ($depth -eq 0) {
                    $pos++
                    break
                }
            }
            $pos++
        }
        $bodyWithBraces = $text.Substring($blockStart, $pos - $blockStart)
        $innerBody = $bodyWithBraces.Substring(1, $bodyWithBraces.Length - 2)

        $attachedComments = @($pendingComments.ToArray())
        $pendingComments.Clear()

        if ($header -match '^@keyframes\s+([a-zA-Z0-9_-]+)') {
            $kfName = $Matches[1]
            $kfRaw = (Normalize-LineEndings "$header $bodyWithBraces")
            $keyframes[$kfName] = [PSCustomObject]@{
                Name     = $kfName
                Section  = $currentSection
                Comments = $attachedComments
                Raw      = $kfRaw
            }
            continue
        }

        if ($header -match '^@media\b') {
            # Parse inner rules inside @media so each inner rule can be matched independently
            $innerParsed = Parse-CssFile -CssText $innerBody
            foreach ($ir in $innerParsed.Rules) {
                $rules.Add([PSCustomObject]@{
                    Index        = $ruleIndex++
                    Section      = $currentSection
                    MediaHeader  = $header
                    Comments     = @($attachedComments + $ir.Comments)
                    SelectorRaw  = $ir.SelectorRaw
                    Selectors    = $ir.Selectors
                    Body         = $ir.Body
                    Raw          = $ir.Raw
                    KeyframeRefs = $ir.KeyframeRefs
                })
            }
            continue
        }

        # Standard rule
        $cleanHeader = [regex]::Replace($header, '/\*[\s\S]*?\*/', '').Trim()
        $selectors = Split-TopLevelCommas $cleanHeader
        $kfRefs = New-Object System.Collections.Generic.List[string]
        $animMatches = [regex]::Matches($innerBody, '(?i)animation(?:-name)?\s*:\s*([^;]+);')
        foreach ($am in $animMatches) {
            $val = $am.Groups[1].Value
            foreach ($tok in ($val -split '[\s,]+')) {
                $t = $tok.Trim()
                if ($t -ne "" -and $t -notmatch '^(\d|infinite|linear|ease|alternate|forwards|backwards|both|none|running|paused|normal|reverse|steps|cubic-bezier)') {
                    if (-not $kfRefs.Contains($t)) { $kfRefs.Add($t) }
                }
            }
        }

        $rawRule = Normalize-LineEndings "$header $bodyWithBraces"
        $rules.Add([PSCustomObject]@{
            Index        = $ruleIndex++
            Section      = $currentSection
            MediaHeader  = $null
            Comments     = $attachedComments
            SelectorRaw  = $cleanHeader
            Selectors    = $selectors
            Body         = $innerBody
            Raw          = $rawRule
            KeyframeRefs = @($kfRefs.ToArray())
        })
    }

    return [PSCustomObject]@{
        Rules     = $rules
        Keyframes = $keyframes
    }
}

# ============================================================================
# HTML Token Extractor & CSS Selector Matcher
# ============================================================================

$script:StructuralTags = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)
foreach ($t in @("table","thead","tbody","tfoot","tr","td","th","hr","ul","ol","li","form","input","select","textarea","img","code","button","label","p","a","i","span","h1","h2","h3","h4","h5","h6","small","strong","b","fieldset","legend")) {
    [void]$script:StructuralTags.Add($t)
}

function Is-RuntimePluginToken {
    param([string]$Token)
    # Classes/IDs injected only at runtime by JS plugins (Select2, DataTables, Owl Carousel, Bootstrap states, Magnific Popup, Datepicker)
    if ($Token -match '^\.(?:select2|dataTables_|sorting|paginate_|pagination$|owl-(?:stage|item|nav|prev|next|dots|dot|loaded|drag|grab|refresh|hidden)|datepicker|ui-|mfp-|tooltip-inner|bs-tooltip|popover|fade$|in$|open$|show$|active$|collapsed$|collapsing$|disabled$|focus$|selected$|is-valid$|is-invalid$)') {
        return $true
    }
    return $false
}

function Extract-HtmlTokens {
    param(
        [string]$Html,
        [string[]]$ContextTokens,
        [string[]]$ExtraTokens
    )

    # Strip HTML comments so commented documentation does not cause false CSS matches
    $noComments = [regex]::Replace($Html, '<!--[\s\S]*?-->', '')

    $idsAndClasses = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::Ordinal)
    $tags = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)

    # Tags
    foreach ($m in [regex]::Matches($noComments, '<([a-zA-Z][a-zA-Z0-9-]*)(?=[\s/>])')) {
        [void]$tags.Add($m.Groups[1].Value.ToLowerInvariant())
    }

    # IDs (and DataTables runtime *_wrapper IDs for tables)
    foreach ($m in [regex]::Matches($noComments, '(?i)<([a-zA-Z][a-zA-Z0-9-]*)\b[^>]*\bid\s*=\s*(?:"([^"]*)"|''([^'']*)'')')) {
        $tagName = $m.Groups[1].Value.ToLowerInvariant()
        $idVal = if ($m.Groups[2].Success) { $m.Groups[2].Value.Trim() } else { $m.Groups[3].Value.Trim() }
        if ($idVal -ne "") {
            [void]$idsAndClasses.Add("#$idVal")
            if ($tagName -eq "table" -or $idVal -like "datatable*") {
                [void]$idsAndClasses.Add("#${idVal}_wrapper")
            }
        }
    }

    # Classes
    foreach ($m in [regex]::Matches($noComments, '(?i)\bclass\s*=\s*(?:"([^"]*)"|''([^'']*)'')')) {
        $clsStr = if ($m.Groups[1].Success) { $m.Groups[1].Value } else { $m.Groups[2].Value }
        foreach ($c in ($clsStr -split '\s+')) {
            $trimmed = $c.Trim()
            if ($trimmed -ne "") {
                [void]$idsAndClasses.Add(".$trimmed")
            }
        }
    }

    # Context & extra tokens declared in manifest
    foreach ($tok in @($ContextTokens) + @($ExtraTokens)) {
        if ([string]::IsNullOrWhiteSpace($tok)) { continue }
        $t = $tok.Trim()
        if ($t.StartsWith("#") -or $t.StartsWith(".")) {
            [void]$idsAndClasses.Add($t)
        } else {
            [void]$tags.Add($t.ToLowerInvariant())
        }
    }

    return [PSCustomObject]@{
        Tokens = $idsAndClasses
        Tags   = $tags
    }
}

function Precompute-SelectorInfo {
    param([string]$Selector)

    # Remove :not(...) arguments so negated classes are not required to exist
    $cleaned = [regex]::Replace($Selector, ':not\([^)]*\)', '')
    # Remove attribute selectors [...] so values like [href="#x"] aren't misread as #x
    $cleaned = [regex]::Replace($cleaned, '\[[^\]]*\]', '')
    # Unwrap :has(...) / :is(...) / :where(...) so their inner tokens are evaluated
    $cleaned = [regex]::Replace($cleaned, ':(?:has|is|where)\(', ' ')
    $cleaned = $cleaned -replace '\)', ' '
    # Remove pseudo-elements / pseudo-classes (:hover, ::before, :nth-child(2n), etc.)
    $cleaned = [regex]::Replace($cleaned, '::?[a-zA-Z0-9_-]+(?:\([^)]*\))?', '')

    $requiredTokens = New-Object System.Collections.Generic.List[string]
    foreach ($m in [regex]::Matches($cleaned, '[#.][a-zA-Z0-9_-]+')) {
        if (-not (Is-RuntimePluginToken $m.Value)) {
            if (-not $requiredTokens.Contains($m.Value)) {
                $requiredTokens.Add($m.Value)
            }
        }
    }

    $tagScan = [regex]::Replace($cleaned, '[#.][a-zA-Z0-9_-]+', ' ')
    $requiredTags = New-Object System.Collections.Generic.List[string]
    foreach ($tm in [regex]::Matches($tagScan, '\b([a-zA-Z][a-zA-Z0-9-]*)\b')) {
        $tagName = $tm.Groups[1].Value.ToLowerInvariant()
        if ($script:StructuralTags.Contains($tagName) -and -not $requiredTags.Contains($tagName)) {
            $requiredTags.Add($tagName)
        }
    }

    return [PSCustomObject]@{
        RequiredTokens = @($requiredTokens.ToArray())
        RequiredTags   = @($requiredTags.ToArray())
    }
}

function Test-RuleMatchesHtml {
    param(
        [PSCustomObject]$Rule,
        [System.Collections.Generic.HashSet[string]]$HtmlTokens,
        [System.Collections.Generic.HashSet[string]]$HtmlTags,
        [System.Collections.Generic.HashSet[string]]$ContextTokenSet
    )
    foreach ($selInfo in $Rule.SelectorInfos) {
        if ($selInfo.RequiredTokens.Count -eq 0) { continue }

        $allPresent = $true
        $nonContextStaticCount = 0
        foreach ($tok in $selInfo.RequiredTokens) {
            if (-not $HtmlTokens.Contains($tok)) {
                $allPresent = $false
                break
            }
            if (-not $ContextTokenSet.Contains($tok)) {
                $nonContextStaticCount++
            }
        }
        if (-not $allPresent) { continue }

        $tagsPresent = $true
        foreach ($tag in $selInfo.RequiredTags) {
            if (-not $HtmlTags.Contains($tag)) {
                $tagsPresent = $false
                break
            }
        }
        if (-not $tagsPresent) { continue }

        # Skip rules that match ONLY via an inherited contextToken with no local token or structural tag
        if ($nonContextStaticCount -eq 0 -and $selInfo.RequiredTags.Count -eq 0) {
            continue
        }

        return $true
    }
    return $false
}

function Format-StyleBlock {
    param(
        [PSCustomObject[]]$MatchedRules,
        [hashtable]$KeyframesMap,
        [string]$Indent = ""
    )

    if ($MatchedRules.Count -eq 0) {
        return ""
    }

    $lines = New-Object System.Collections.Generic.List[string]
    $lines.Add("${Indent}<style>")

    $usedKeyframes = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::Ordinal)
    $mediaGroups = New-Object System.Collections.Specialized.OrderedDictionary

    $first = $true
    foreach ($rule in $MatchedRules) {
        foreach ($kf in $rule.KeyframeRefs) {
            if ($KeyframesMap.ContainsKey($kf)) {
                [void]$usedKeyframes.Add($kf)
            }
        }

        if ($null -ne $rule.MediaHeader) {
            if (-not $mediaGroups.Contains($rule.MediaHeader)) {
                $mediaGroups[$rule.MediaHeader] = New-Object System.Collections.Generic.List[PSCustomObject]
            }
            $mediaGroups[$rule.MediaHeader].Add($rule)
            continue
        }

        if (-not $first) { $lines.Add("") }
        $first = $false

        foreach ($c in $rule.Comments) {
            foreach ($cl in (($c -replace "`r`n", "`n") -split "`n")) {
                $lines.Add("${Indent}`t$cl")
            }
        }
        foreach ($rl in (($rule.Raw -replace "`r`n", "`n") -split "`n")) {
            $lines.Add("${Indent}`t$rl")
        }
    }

    # Emit @media groups if any
    foreach ($mediaHdr in $mediaGroups.Keys) {
        if (-not $first) { $lines.Add("") }
        $first = $false
        $lines.Add("${Indent}`t$mediaHdr {")
        foreach ($mr in $mediaGroups[$mediaHdr]) {
            foreach ($c in $mr.Comments) {
                foreach ($cl in (($c -replace "`r`n", "`n") -split "`n")) {
                    $lines.Add("${Indent}`t`t$cl")
                }
            }
            foreach ($rl in (($mr.Raw -replace "`r`n", "`n") -split "`n")) {
                $lines.Add("${Indent}`t`t$rl")
            }
        }
        $lines.Add("${Indent}`t}")
    }

    # Emit referenced @keyframes
    foreach ($kfName in $usedKeyframes) {
        $kf = $KeyframesMap[$kfName]
        if (-not $first) { $lines.Add("") }
        $first = $false
        foreach ($c in $kf.Comments) {
            foreach ($cl in (($c -replace "`r`n", "`n") -split "`n")) {
                $lines.Add("${Indent}`t$cl")
            }
        }
        foreach ($rl in (($kf.Raw -replace "`r`n", "`n") -split "`n")) {
            $lines.Add("${Indent}`t$rl")
        }
    }

    $lines.Add("${Indent}</style>")
    return ($lines -join "`r`n")
}

function Format-ScriptBlock {
    param(
        [string]$ScriptPath,
        [string]$Indent = ""
    )
    $raw = (Read-RepoFile $ScriptPath) -replace "`r`n", "`n" -replace "`r", "`n"
    $raw = $raw.Trim("`n")
    $lines = New-Object System.Collections.Generic.List[string]
    $lines.Add("${Indent}<script>")
    foreach ($l in ($raw -split "`n")) {
        if ($l.Trim() -eq "") {
            $lines.Add("")
        } else {
            $lines.Add("${Indent}`t$l")
        }
    }
    $lines.Add("${Indent}</script>")
    return ($lines -join "`r`n")
}

# ============================================================================
# Main Execution
# ============================================================================

Write-Host "Loading manifest: $ManifestPath" -ForegroundColor Cyan
$manifest = (Read-RepoFile $ManifestPath) | ConvertFrom-Json

Write-Host "Parsing CSS source: $($manifest.cssSource)" -ForegroundColor Cyan
$cssParsed = Parse-CssFile -CssText (Read-RepoFile $manifest.cssSource)
foreach ($rule in $cssParsed.Rules) {
    $infos = New-Object System.Collections.Generic.List[PSCustomObject]
    foreach ($sel in $rule.Selectors) {
        $infos.Add((Precompute-SelectorInfo -Selector $sel))
    }
    Add-Member -InputObject $rule -MemberType NoteProperty -Name SelectorInfos -Value @($infos.ToArray())
}
Write-Host ("  Parsed {0} CSS rules and {1} @keyframes blocks." -f $cssParsed.Rules.Count, $cssParsed.Keyframes.Count)

# 1. Assign Level-0 CSS rules
$level0Assigned = @{}
$level0RuleIds = New-Object 'System.Collections.Generic.HashSet[int]'
$coveredRuleIds = New-Object 'System.Collections.Generic.HashSet[int]'

foreach ($prop in $manifest.level0CssAssignment.PSObject.Properties) {
    $targetFile = $prop.Name
    $cfg = $prop.Value
    $sections = @()
    if ($cfg.PSObject.Properties.Name -contains 'sections') { $sections = @($cfg.sections) }
    $includePats = @()
    if ($cfg.PSObject.Properties.Name -contains 'includeSelectorPatterns') { $includePats = @($cfg.includeSelectorPatterns) }
    $excludePats = @()
    if ($cfg.PSObject.Properties.Name -contains 'excludeSelectorPatterns') { $excludePats = @($cfg.excludeSelectorPatterns) }

    $matchedList = New-Object System.Collections.Generic.List[PSCustomObject]
    foreach ($rule in $cssParsed.Rules) {
        $inSection = ($sections -contains $rule.Section)
        $isExcluded = $false
        if ($inSection -and $excludePats.Count -gt 0) {
            foreach ($pat in $excludePats) {
                if ($rule.SelectorRaw -match $pat) { $isExcluded = $true; break }
                foreach ($s in $rule.Selectors) {
                    if ($s -match $pat) { $isExcluded = $true; break }
                }
                if ($isExcluded) { break }
            }
        }
        $isIncluded = $false
        if ($includePats.Count -gt 0) {
            foreach ($pat in $includePats) {
                if ($rule.SelectorRaw -match $pat) { $isIncluded = $true; break }
                foreach ($s in $rule.Selectors) {
                    if ($s -match $pat) { $isIncluded = $true; break }
                }
                if ($isIncluded) { break }
            }
        }

        if (($inSection -and -not $isExcluded) -or $isIncluded) {
            $matchedList.Add($rule)
            [void]$level0RuleIds.Add($rule.Index)
            [void]$coveredRuleIds.Add($rule.Index)
        }
    }
    $level0Assigned[$targetFile] = $matchedList.ToArray()
    Write-Host ("  Level-0 CSS assigned to {0}: {1} rules" -f $targetFile, $matchedList.Count)
}

# 2. Build all S2 files
$outputDir = $manifest.outputDir
$generatedRelativePaths = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)
$leakedEventsCount = 0
$eventCheckRegex = '(?i)\bon(?:click|change|input|blur|focus|keyup|keydown|keypress|submit|mouseover|mouseout|mousedown|mouseup|mouseenter|mouseleave|dblclick)\s*='

foreach ($entry in $manifest.files) {
    $outRel = "$outputDir/$($entry.output)" -replace '\\', '/'
    [void]$generatedRelativePaths.Add($outRel)

    # Extract all parts
    $partOutputs = New-Object System.Collections.Generic.List[string]
    foreach ($part in $entry.parts) {
        $partOutputs.Add((Extract-Part -Part $part))
    }
    $bodyHtml = ($partOutputs -join "`r`n`r`n")

    $hasScript = ($entry.PSObject.Properties.Name -contains 'script') -and (-not [string]::IsNullOrWhiteSpace($entry.script))

    if ($entry.level -eq 0) {
        $rulesForFile = if ($level0Assigned.ContainsKey($entry.output)) { $level0Assigned[$entry.output] } else { @() }
        $styleBlock = Format-StyleBlock -MatchedRules $rulesForFile -KeyframesMap $cssParsed.Keyframes -Indent "`t"
        $scriptBlock = if ($hasScript) { Format-ScriptBlock -ScriptPath $entry.script -Indent "`t" } else { "" }

        $finalHtml = $bodyHtml.Replace("{{STYLE}}", $styleBlock)
        if ($finalHtml.Contains("{{SCRIPT}}")) {
            if ($scriptBlock -ne "") {
                $finalHtml = $finalHtml.Replace("{{SCRIPT}}", $scriptBlock)
            } else {
                $finalHtml = $finalHtml -replace "\r?\n\{\{SCRIPT\}\}", ""
            }
        }
    } else {
        # Level 1 & Level 2: slice non-Level-0 CSS rules
        $contextTokens = @()
        if ($entry.PSObject.Properties.Name -contains 'contextTokens') { $contextTokens = @($entry.contextTokens) }
        $extraTokens = @()
        if ($entry.PSObject.Properties.Name -contains 'extraCssTokens') { $extraTokens = @($entry.extraCssTokens) }

        $contextSet = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::Ordinal)
        foreach ($ct in $contextTokens) { [void]$contextSet.Add($ct) }

        $extractedTokens = Extract-HtmlTokens -Html $bodyHtml -ContextTokens $contextTokens -ExtraTokens $extraTokens
        $matchedRules = New-Object System.Collections.Generic.List[PSCustomObject]
        foreach ($rule in $cssParsed.Rules) {
            if ($level0RuleIds.Contains($rule.Index)) { continue }
            if (Test-RuleMatchesHtml -Rule $rule -HtmlTokens $extractedTokens.Tokens -HtmlTags $extractedTokens.Tags -ContextTokenSet $contextSet) {
                $matchedRules.Add($rule)
                [void]$coveredRuleIds.Add($rule.Index)
            }
        }

        $sectionsOut = New-Object System.Collections.Generic.List[string]
        $styleBlock = Format-StyleBlock -MatchedRules $matchedRules.ToArray() -KeyframesMap $cssParsed.Keyframes -Indent ""
        if ($styleBlock -ne "") {
            $sectionsOut.Add($styleBlock)
        }
        if ($hasScript) {
            $sectionsOut.Add((Format-ScriptBlock -ScriptPath $entry.script -Indent ""))
        }
        $sectionsOut.Add($bodyHtml)
        $finalHtml = ($sectionsOut -join "`r`n`r`n") + "`r`n"
    }

    # Verify zero leaked inline event attributes outside <script> tags
    $htmlWithoutScripts = [regex]::Replace($finalHtml, '(?is)<script\b[^>]*>.*?</script>', '')
    $eventMatches = [regex]::Matches($htmlWithoutScripts, $eventCheckRegex)
    if ($eventMatches.Count -gt 0) {
        $leakedEventsCount += $eventMatches.Count
        Write-Warning ("Leaked inline event attribute(s) in {0}: {1}" -f $entry.output, (($eventMatches | ForEach-Object { $_.Value }) -join ", "))
    }

    if (-not $CheckOnly) {
        Write-RepoFile -RelativePath $outRel -Content $finalHtml
    }
}

# 3. Check for orphaned files in outputDir
$outFullDir = Resolve-RepoPath $outputDir
$orphans = New-Object System.Collections.Generic.List[string]
if (Test-Path -LiteralPath $outFullDir) {
    Get-ChildItem -Path $outFullDir -Recurse -File -Filter "*.html" | ForEach-Object {
        $rel = $_.FullName.Substring($repoRoot.Length + 1) -replace '\\', '/'
        if (-not $generatedRelativePaths.Contains($rel)) {
            $orphans.Add($rel)
        }
    }
}

# 4. Report CSS coverage
$unmatchedRules = New-Object System.Collections.Generic.List[PSCustomObject]
foreach ($rule in $cssParsed.Rules) {
    if (-not $coveredRuleIds.Contains($rule.Index)) {
        $unmatchedRules.Add($rule)
    }
}

Write-Host ""
Write-Host "================ Prototype Build Report ================" -ForegroundColor Green
Write-Host ("  Files generated:       {0}" -f $manifest.files.Count)
Write-Host ("  Orphaned S2 files:     {0}" -f $orphans.Count)
Write-Host ("  Leaked on* handlers:   {0}" -f $leakedEventsCount)
Write-Host ("  CSS rules covered:     {0} / {1}" -f $coveredRuleIds.Count, $cssParsed.Rules.Count)
Write-Host "========================================================" -ForegroundColor Green

if ($orphans.Count -gt 0) {
    Write-Host "`nOrphaned files in $outputDir (not in manifest):" -ForegroundColor Yellow
    foreach ($o in $orphans) { Write-Host "  - $o" -ForegroundColor Yellow }
}

if ($unmatchedRules.Count -gt 0) {
    Write-Host ("`nUnmatched CSS rules ({0}):" -f $unmatchedRules.Count) -ForegroundColor Yellow
    foreach ($ur in $unmatchedRules) {
        Write-Host ("  [{0}] {1}" -f $ur.Section, $ur.SelectorRaw) -ForegroundColor Yellow
    }
}
