# Fixed-version native Mac trial

Devon authorized a one-off local trial of the reviewed fork rather than the normal ongoing fork-and-scan onboarding. Preserve the human merge gate; automatic upstream synchronization and production deployment are outside this scope.

The trial uses the source CLI with the built browser UI and a locally compiled Metal inference engine. This avoids using the upstream installer and avoids Electron renderer exposure while assessing model performance. `.trial-data/` and loopback port `11101` separate trial application state from an existing Magnitude installation.

The trial launcher always supplies the local engine installation, disables update downloads and remote access, and starts the child with an environment allowlist. These properties belong to the launcher: invoking other commands directly does not provide equivalent environment filtering. The launcher is not a filesystem or macOS-user sandbox.

Executable archive integrity and dependency remediation remain build requirements, not benefits of owning the GitHub fork. A reviewed source commit does not automatically review separately downloaded executable bytes.

The fork's update preference defaults to off when missing, while preserving explicitly saved preferences. The dedicated trial launcher overrides any saved trial preference back to off on each start. Automatic update execution is also unavailable in the source-development runtime.

No coding-agent configuration, model download, launch agent, system service, or persistent process is installed by the launcher. The trial remains foreground and stops with Ctrl+C.
