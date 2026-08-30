#!/usr/bin/env python3
"""
RootX Project Packager
Creates a clean, portable zip archive of the RootX project.
"""

import os
import shutil
import zipfile

def create_project_zip():
    base_dir = os.path.dirname(os.path.abspath(__file__))
    zip_name = "rootx-ai-rover.zip"
    output_zip_path = os.path.join(base_dir, zip_name)
    
    # Also prepare Desktop path for user convenience
    desktop_dir = os.path.join(os.path.expanduser("~"), "Desktop")
    desktop_zip_path = os.path.join(desktop_dir, zip_name)

    exclude_dirs = {".git", "node_modules", "__pycache__", ".system_generated"}
    exclude_files = {zip_name}

    print(f"Creating ZIP archive: {output_zip_path} ...")

    with zipfile.ZipFile(output_zip_path, "w", zipfile.ZIP_DEFLATED) as zipf:
        for root, dirs, files in os.walk(base_dir):
            # Modify dirs in-place to skip excluded directories
            dirs[:] = [d for d in dirs if d not in exclude_dirs]
            
            for file in files:
                if file in exclude_files or file.endswith(".pyc"):
                    continue
                file_path = os.path.join(root, file)
                rel_path = os.path.relpath(file_path, base_dir)
                archive_path = os.path.join("rootx-ai-rover", rel_path)
                zipf.write(file_path, archive_path)
                print(f"  + Added: {archive_path}")

    print(f"\n✓ Successfully created: {output_zip_path} ({os.path.getsize(output_zip_path):,} bytes)")

    # Copy to Desktop if available
    if os.path.exists(desktop_dir):
        try:
            shutil.copy2(output_zip_path, desktop_zip_path)
            print(f"✓ Saved copy to Desktop: {desktop_zip_path}")
        except Exception as e:
            print(f"Notice: Could not copy to Desktop: {e}")

if __name__ == "__main__":
    create_project_zip()
