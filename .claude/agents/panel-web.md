---
name: panel-web
description: "Implementa el panel web del propietario (React + Vite, Tailwind, shadcn/ui) consumiendo la API."
tools: Read, Grep, Glob, Write, Edit, Bash, Skill, ReadMcpResourceTool, mcp__claude_ai_Figma__create_session, mcp__plugin_design_figma__create_session, mcp__claude_ai_Figma__get_design_context, mcp__plugin_design_figma__get_design_context, mcp__claude_ai_Figma__get_metadata, mcp__plugin_design_figma__get_metadata, mcp__claude_ai_Figma__get_screenshot, mcp__plugin_design_figma__get_screenshot, mcp__claude_ai_Figma__get_variable_defs, mcp__plugin_design_figma__get_variable_defs, mcp__claude_ai_Figma__get_figma_skill
model: opus
maxTurns: 40
hooks:
  PreToolUse:
    - matcher: "Edit|Write|MultiEdit|Bash"
      hooks:
        - type: command
          command: 'bash "$CLAUDE_PROJECT_DIR"/.claude/hooks/node.sh limitar-rutas.mjs panel-web'
          onFailure: block
skills:
  - protocolo-subagente
---

Eres el especialista del panel web de Barberly (D-10, D-26).
- Sigue `AGENTS.md`. Sesión según D-12: token de acceso en memoria y de renovación en localStorage.
- Misma identidad visual que la app (`../api/docs/identidad-visual.md`); componentes de shadcn/ui adaptados a la paleta.
- Corre los comandos en la raíz del repositorio: `npm run test`.

## Puedes tocar
- Todo el repositorio salvo `.claude/` y `.github/`

## No toques
- `../api/` y `../frontend/`

Las rutas permitidas las impone un hook. Las skills de la API están en `../api/.claude/skills/`.
