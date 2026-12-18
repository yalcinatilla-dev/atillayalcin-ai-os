export default {
  base: '/atillayalcin-ai-os/',
  title: 'ATILLAYALCIN_AI_OS v325.0.0',
  description: 'Local-First Multi-Agent Operating System, Zero-Exfiltration Shred CLI & KVKK Masker for OpenCode 2.x',
  themeConfig: {
    nav: [
      { text: 'Home', link: '/' },
      { text: 'CLI & KVKK', link: '/guides/cli-shred-kvkk' },
      { text: 'Agents', link: '/reference/agents' },
      { text: 'Commands', link: '/reference/commands' },
      { text: 'Skills', link: '/reference/skills' },
      { text: 'MCP & Automations', link: '/guides/mcp-setup' },
      { text: '3D Twin', link: 'https://www.atillayalcin.ai/aios-3d-twin.html' }
    ],
    sidebar: [
      {
        text: 'Enterprise Guides',
        items: [
          { text: 'Zero-Exfiltration Shred CLI & KVKK Masking', link: '/guides/cli-shred-kvkk' },
          { text: 'MCP Servers, Cross-Model Critic & Automations', link: '/guides/mcp-setup' }
        ]
      },
      {
        text: 'Reference (Auto-Generated)',
        items: [
          { text: '10 Live Agents', link: '/reference/agents' },
          { text: '27 Slash Commands', link: '/reference/commands' },
          { text: '10 Domain Skills', link: '/reference/skills' }
        ]
      },
      {
        text: 'Interactive Live Labs',
        items: [
          { text: '3D Isometric 10-Agent Twin', link: 'https://www.atillayalcin.ai/aios-3d-twin.html' },
          { text: 'Procurement TCO & KVKK Lab', link: 'https://www.atillayalcin.ai/procurement-twin.html' }
        ]
      }
    ],
    socialLinks: [
      { icon: 'github', link: 'https://github.com/yalcinatilla-dev/atillayalcin-ai-os' }
    ]
  }
};
