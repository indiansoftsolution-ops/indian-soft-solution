'use client'

import React from 'react'

type BlogContentRendererProps = {
  content: string
  className?: string
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function formatInlineMarkdown(line: string): string {
  let out = escapeHtml(line)

  // Support explicit <u>...</u> underline tags
  out = out.replace(
    /&lt;u&gt;([\s\S]*?)&lt;\/u&gt;/gi,
    '<u class="underline decoration-slate-700 underline-offset-2">$1</u>'
  )

  // Support **bold**
  out = out.replace(
    /\*\*([^*]+)\*\*/g,
    '<strong class="font-extrabold text-slate-950">$1</strong>'
  )

  // Support *italic* (without touching **bold** or bullet prefix)
  out = out.replace(
    /(?<!\*)\*([^*\n]+)\*(?!\*)/g,
    '<em class="italic text-slate-900">$1</em>'
  )

  // Support [label](https://...)
  out = out.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener noreferrer" class="font-semibold text-blue-600 underline hover:text-blue-700">$1</a>'
  )

  return out
}

function markdownToHtml(raw: string): string {
  const lines = raw.replace(/\r\n/g, '\n').split('\n')
  const html: string[] = []

  let inCodeBlock = false
  let codeLines: string[] = []
  let inList = false

  const closeListIfOpen = () => {
    if (inList) {
      html.push(
        '</ul>'
      )
      inList = false
    }
  }

  for (const line of lines) {
    const trimmed = line.trim()

    // Code block toggle ```
    if (trimmed.startsWith('```')) {
      closeListIfOpen()
      if (!inCodeBlock) {
        inCodeBlock = true
        codeLines = []
      } else {
        inCodeBlock = false
        html.push(
          `<pre class="my-4 overflow-x-auto rounded-xl bg-slate-900 p-4 text-xs leading-relaxed text-slate-100"><code>${escapeHtml(
            codeLines.join('\n')
          )}</code></pre>`
        )
      }
      continue
    }

    if (inCodeBlock) {
      codeLines.push(line)
      continue
    }

    // Headings (## and ###)
    if (trimmed.startsWith('### ')) {
      closeListIfOpen()
      html.push(
        `<h3 class="mt-6 mb-2 text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl">${formatInlineMarkdown(
          trimmed.slice(4).trim()
        )}</h3>`
      )
      continue
    }

    if (trimmed.startsWith('## ')) {
      closeListIfOpen()
      html.push(
        `<h2 class="mt-7 mb-2.5 text-xl font-black tracking-tight text-slate-950 sm:text-2xl">${formatInlineMarkdown(
          trimmed.slice(3).trim()
        )}</h2>`
      )
      continue
    }

    // Bullet points (• , - , * )
    if (/^(•|-|\*)\s+/.test(trimmed)) {
      if (!inList) {
        html.push(
          '<ul class="my-3 list-disc space-y-1.5 pl-6 text-sm leading-relaxed text-slate-800 sm:text-base">'
        )
        inList = true
      }
      const itemText = trimmed.replace(/^(•|-|\*)\s+/, '')
      html.push(`<li>${formatInlineMarkdown(itemText)}</li>`)
      continue
    }

    closeListIfOpen()

    // Empty line spacing
    if (!trimmed) {
      html.push('<div class="h-3"></div>')
      continue
    }

    // Standard paragraph
    html.push(
      `<p class="my-2.5 text-sm leading-relaxed text-slate-800 sm:text-base">${formatInlineMarkdown(
        line
      )}</p>`
    )
  }

  closeListIfOpen()

  if (inCodeBlock && codeLines.length > 0) {
    html.push(
      `<pre class="my-4 overflow-x-auto rounded-xl bg-slate-900 p-4 text-xs leading-relaxed text-slate-100"><code>${escapeHtml(
        codeLines.join('\n')
      )}</code></pre>`
    )
  }

  return html.join('')
}

export default function BlogContentRenderer({
  content,
  className = '',
}: BlogContentRendererProps) {
  const trimmed = (content || '').trim()
  if (!trimmed) return null

  const containsHtmlTags =
    /<(p|h1|h2|h3|h4|strong|b|em|i|u|ul|ol|li|a|img|pre|code|table|thead|tbody|tr|th|td|blockquote|div|br)\b/i.test(
      trimmed
    )

  const finalHtml = containsHtmlTags ? trimmed : markdownToHtml(trimmed)

  return (
    <div
      dangerouslySetInnerHTML={{ __html: finalHtml }}
      className={`blog-formatted-content max-w-none text-slate-800 [&_a]:font-semibold [&_a]:text-blue-600 [&_a]:underline [&_b]:font-extrabold [&_b]:text-slate-950 [&_em]:italic [&_h2]:mb-2.5 [&_h2]:mt-7 [&_h2]:text-xl [&_h2]:font-black [&_h2]:text-slate-950 [&_h3]:mb-2 [&_h3]:mt-6 [&_h3]:text-lg [&_h3]:font-extrabold [&_h3]:text-slate-900 [&_i]:italic [&_li]:my-1 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:my-2.5 [&_p]:text-sm [&_p]:leading-relaxed [&_p]:sm:text-base [&_pre]:my-4 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-slate-900 [&_pre]:p-4 [&_pre]:text-xs [&_pre]:text-slate-100 [&_strong]:font-extrabold [&_strong]:text-slate-950 [&_table]:my-4 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-slate-300 [&_td]:p-2.5 [&_th]:border [&_th]:border-slate-300 [&_th]:bg-slate-100 [&_th]:p-2.5 [&_th]:text-left [&_u]:underline [&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-6 ${className}`}
    />
  )
}