"""MongoDB MCP Server — intégration officielle hackathon (ADK McpToolset)."""

from __future__ import annotations



import os

from functools import lru_cache



_mcp_toolset = None

_mcp_init_error: str | None = None





def is_mongodb_mcp_enabled() -> bool:

    flag = os.getenv("MONGODB_MCP_ENABLED", "true").lower()

    return flag in ("1", "true", "yes") and bool(os.getenv("MONGODB_URI", "").strip())





def get_mongodb_mcp_status() -> dict:

    return {

        "enabled": is_mongodb_mcp_enabled(),

        "available": _mcp_toolset is not None,

        "error": _mcp_init_error,

        "read_only": os.getenv("MONGODB_MCP_READ_ONLY", "false").lower() in ("1", "true", "yes"),

    }





@lru_cache(maxsize=1)

def _connection_string() -> str:

    return os.getenv("MONGODB_URI", "").strip()





def get_mongodb_mcp_toolset():

    """Retourne un McpToolset singleton ou None si indisponible."""

    global _mcp_toolset, _mcp_init_error



    if _mcp_toolset is not None:

        return _mcp_toolset



    if not is_mongodb_mcp_enabled():

        return None



    try:

        from google.adk.tools.mcp_tool import McpToolset

        from google.adk.tools.mcp_tool.mcp_session_manager import StdioConnectionParams

        from mcp import StdioServerParameters



        read_only = os.getenv("MONGODB_MCP_READ_ONLY", "false").lower() in ("1", "true", "yes")

        pkg_version = os.getenv("MONGODB_MCP_PACKAGE_VERSION", "1.12.0").strip()

        pkg = f"mongodb-mcp-server@{pkg_version}" if pkg_version else "mongodb-mcp-server"

        args = ["-y", pkg]

        if read_only:

            args.append("--readOnly")



        _mcp_toolset = McpToolset(

            connection_params=StdioConnectionParams(

                server_params=StdioServerParameters(

                    command="npx",

                    args=args,

                    env={

                        "MDB_MCP_CONNECTION_STRING": _connection_string(),

                        "MDB_MCP_READ_ONLY": "true" if read_only else "false",

                    },

                ),

                timeout=int(os.getenv("MONGODB_MCP_TIMEOUT", "45")),

            ),

        )

        print(f"[MongoDB MCP] Toolset initialisé ({pkg} via npx)")

        return _mcp_toolset



    except Exception as e:

        _mcp_init_error = str(e)

        print(f"[MongoDB MCP] Indisponible — fallback outils natifs: {e}")

        return None





def build_agent_tools(include_mcp: bool = True) -> list:

    """Outils ADK : MCP MongoDB + wrappers PyMongo (sans casser l'existant)."""

    from config.agent_tools import get_native_mongodb_tools



    tools: list = get_native_mongodb_tools()

    if include_mcp and is_mongodb_mcp_enabled():

        mcp = get_mongodb_mcp_toolset()

        if mcp is not None:

            tools = [mcp, *tools]

    return tools

