mod commands;
use commands::*;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_os::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            get_dir_contents,
            get_home_dir,
            get_special_dirs,
            rename_item,
            delete_item,
            create_folder,
            get_disk_info,
            copy_item,
            move_item,
            load_rules,
            save_rules,
            organize_folder,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
