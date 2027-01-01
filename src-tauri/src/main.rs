#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::{sync::Once, thread, time::Duration};
use tauri::Manager;

#[tauri::command]
fn reveal_main(window: tauri::WebviewWindow) {
    static FIRST_SHOW: Once = Once::new();
    FIRST_SHOW.call_once(|| {
        let _ = window.show();
    });
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![reveal_main])
        .setup(|app| {
            // Don't leave an invisible process if the initial navigation stalls.
            let window = app.get_webview_window("main").expect("扫雷主窗口未创建");
            thread::spawn(move || {
                thread::sleep(Duration::from_secs(3));
                reveal_main(window);
            });
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("无法启动扫雷");
}
