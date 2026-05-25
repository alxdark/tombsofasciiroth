FROM mcr.microsoft.com/devcontainers/base:ubuntu

# Install RTK to system-wide location so all users can access it
RUN curl -fsSL https://raw.githubusercontent.com/rtk-ai/rtk/refs/heads/master/install.sh | sh && \
    install -m 755 /root/.local/bin/rtk /usr/local/bin/rtk

# Initialize RTK hooks in Claude Code settings for the vscode user
USER vscode
RUN rtk init -g --hook-only
USER root
