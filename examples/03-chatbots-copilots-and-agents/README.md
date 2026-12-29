# Three ways to prepare for a weekly sales review

The YAML describes three illustrative workflows for the same team. Use it to compare who directs the task, which operations the system can use, and when a person must approve an action. These are example configurations. An application would have to implement the call limit and enforce the permission and approval rules.

Run this check from the repository root with Python 3 and PyYAML already installed.

```powershell
python -B -c 'from pathlib import Path; import yaml; p = Path("examples/03-chatbots-copilots-and-agents/workflows.yaml"); w = yaml.safe_load(p.read_text(encoding="utf-8")); assert set(w) == {"chatbot", "copilot", "agent"}; a = w["agent"]; assert a["max_tool_calls"] == 4; assert set(a["allowed_tools"]) == {"read_weekly_sales", "read_store_calendar"}; assert set(a["human_approval_required_for"]) == {"send_summary", "publish_report", "change_targets"}; print("Workflow policy examples validated")'
```

The check validates the example data. It does not run an agent or establish enforcement in a deployed system.
