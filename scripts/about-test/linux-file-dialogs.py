import argparse
import sys

import gi

gi.require_version("Atspi", "2.0")
from gi.repository import Atspi


def descendants(root):
    pending = [root]
    visited = 0
    while pending:
        node = pending.pop()
        visited += 1
        if visited > 5000:
            raise RuntimeError("Linux dialog accessibility tree exceeds 5000 nodes")
        yield node
        pending.extend(node.get_child_at_index(i) for i in range(node.get_child_count()))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("operation", choices=["check", "location", "path", "accept", "cancel"])
    parser.add_argument("pid", type=int, nargs="?")
    parser.add_argument("value", nargs="?")
    args = parser.parse_args()
    if args.operation == "check":
        return
    desktop = Atspi.get_desktop(0)
    apps = [
        desktop.get_child_at_index(i) for i in range(desktop.get_child_count())
        if desktop.get_child_at_index(i).get_process_id() == args.pid
    ]
    if len(apps) != 1:
        raise RuntimeError(f"Expected one accessible application for test PID {args.pid}, found {len(apps)}")
    choosers = [
        apps[0].get_child_at_index(i) for i in range(apps[0].get_child_count())
        if apps[0].get_child_at_index(i).get_role() == Atspi.Role.FILE_CHOOSER
        and apps[0].get_child_at_index(i).get_state_set().contains(Atspi.StateType.SHOWING)
    ]
    if len(choosers) != 1:
        raise RuntimeError(f"Expected one native file chooser in PID {args.pid}, found {len(choosers)}")
    if args.operation == "location":
        actions = []
        for node in descendants(choosers[0]):
            action = node.get_action_iface()
            if action:
                for index in range(action.get_n_actions()):
                    if Atspi.Action.get_action_name(node, index) == "show_location":
                        actions.append((node, index))
        if len(actions) != 1 or not Atspi.Action.do_action(*actions[0]):
            raise RuntimeError("GTK file chooser could not show its location field")
        print("ok")
        return
    candidates = []
    cancel_names = {"Cancel", "Cancelar", "Annuler", "Abbrechen", "キャンセル", "取消"}
    for node in descendants(choosers[0]):
        states = node.get_state_set()
        if args.operation == "path":
            if states.contains(Atspi.StateType.SHOWING) and states.contains(Atspi.StateType.EDITABLE):
                candidates.append(node)
        elif (node.get_role() == Atspi.Role.PUSH_BUTTON
              and (
                  (args.operation == "accept" and states.contains(Atspi.StateType.IS_DEFAULT))
                  or (args.operation == "cancel" and node.get_name() in cancel_names)
              )
              and states.contains(Atspi.StateType.SHOWING)
              and states.contains(Atspi.StateType.ENABLED)):
            candidates.append(node)
    if args.operation == "path" and len(candidates) > 1:
        candidates = [node for node in candidates if node.get_state_set().contains(Atspi.StateType.FOCUSED)]
    if len(candidates) != 1:
        raise RuntimeError(f"Expected one {args.operation} target in test PID {args.pid}, found {len(candidates)}")
    target = candidates[0]
    if args.operation == "path":
        if not target.get_editable_text_iface().set_text_contents(args.value):
            raise RuntimeError("GTK rejected the requested file path")
        actual = Atspi.Text.get_text(target, 0, -1)
        if actual != args.value:
            raise RuntimeError(f"GTK path differs: expected {args.value!r}, got {actual!r}")
    else:
        action = target.get_action_iface()
        if action.get_n_actions() != 1 or not action.do_action(0):
            raise RuntimeError("GTK default confirmation action failed")
    print("ok")

if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print(f"Linux file dialog: {error}", file=sys.stderr)
        sys.exit(1)
