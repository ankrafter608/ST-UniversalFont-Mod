import { saveSettingsDebounced } from '../../../../script.js';
import { extension_settings, renderExtensionTemplateAsync, getContext } from '../../../extensions.js';

const extensionName = 'third-party/SillyTavern-UniversalFont';
const defaultSettings = {
    selectedFontId: 'default',
    fontSize: 1.0,
    customFonts: {}, 
};

async function loadSettings() {
    console.log('UniversalFont: Loading settings...');
    const context = getContext();
    const settings = context.extensionSettings;
    
    if (settings.nerdFont && !settings.universalFont) {
        settings.universalFont = settings.nerdFont;
        delete settings.nerdFont;
    }

    if (!settings.universalFont) {
        settings.universalFont = {};
    }
    
    if (!settings.universalFont.customFonts) {
        settings.universalFont.customFonts = {};
    }

    for (const key in defaultSettings) {
        if (settings.universalFont[key] === undefined) {
            settings.universalFont[key] = defaultSettings[key];
        }
    }
    extension_settings.universalFont = settings.universalFont;
}

function applyStyles() {
    const settings = extension_settings.universalFont;
    $('#st-universal-font-dynamic-styles').remove();
    
    if (settings.selectedFontId === 'default') {
        console.log('UniversalFont: System Default selected.');
        return;
    }

    let styleContent = '';
    const selectedFont = settings.customFonts[settings.selectedFontId];
    
    if (selectedFont && selectedFont.data) {
        console.log('UniversalFont: Applying custom font', selectedFont.name);
        styleContent = `
            @font-face {
                font-family: 'ST-Dynamic-Font';
                src: url('${selectedFont.data}') format('${selectedFont.format}');
                font-weight: normal;
                font-style: normal;
                font-display: swap;
            }
            :root {
                --st-universal-font: 'ST-Dynamic-Font';
                --st-universal-font-size: ${settings.fontSize}rem;
            }
            
            /* Apply FONT FAMILY to UI elements */
            body, .mes_text, #send_textarea, .menu_button, .list-group-item, .text_pole, .input_pau, .chat-view-textarea, .character-name, .inline-drawer-header-label {
                font-family: var(--st-universal-font), "Noto Sans", sans-serif !important;
            }

            /* Apply FONT SIZE only to text areas, keeping UI icons original size */
            body, .mes_text, .chat-view-textarea {
                font-size: var(--st-universal-font-size) !important;
            }

            /* ICON FIX - Keep FontAwesome and prevent size overrides */
            .fa, .fas, .far, .fal, .fab, .fa-solid, .fa-brands, .fa-regular, .inline-drawer-icon, .inline-drawer-header-arrow {
                font-family: "Font Awesome 6 Free", "Font Awesome 6 Brands", "Font Awesome 5 Free" !important;
                /* No font-size override here to allow ST default icon sizing */
                font-style: normal !important;
            }

            code, pre {
                font-family: var(--st-universal-font), monospace !important;
                font-size: 0.9em !important;
            }
        `;
        
        $(`<style id="st-universal-font-dynamic-styles">${styleContent}</style>`).appendTo('head');
    }
}

function updateFontList($select) {
    const settings = extension_settings.universalFont;
    const currentId = settings.selectedFontId;
    
    $select.empty();
    $select.append(`<option value="default" ${currentId === 'default' ? 'selected' : ''}>System Default (No Changes)</option>`);
    
    Object.keys(settings.customFonts).forEach(id => {
        const font = settings.customFonts[id];
        const selected = currentId === id ? 'selected' : '';
        $select.append(`<option value="${id}" ${selected}>${font.name}</option>`);
    });
}

jQuery(async () => {
    try {
        console.log('UniversalFont: Extension initializing...');
        await loadSettings();
        applyStyles();

        const settingsHtml = await renderExtensionTemplateAsync(extensionName, 'settings');
        const $settings = $(settingsHtml);
        const $select = $settings.find('#universal-font-family-select');
        const $fileInput = $settings.find('#universal-font-file-input');
        const $sizeInput = $settings.find('#universal-font-size-input');

        updateFontList($select);
        $sizeInput.val(extension_settings.universalFont.fontSize);

        $select.on('change', function() {
            extension_settings.universalFont.selectedFontId = $(this).val();
            saveSettingsDebounced();
            applyStyles();
        });

        $settings.find('#universal-font-upload-btn').on('click', () => $fileInput.click());
        
        $fileInput.on('change', function(e) {
            const file = e.target.files[0];
            if (!file) return;

            if (file.size > 20 * 1024 * 1024) {
                toastr.error('Font file is too large (max 20MB)');
                return;
            }

            const reader = new FileReader();
            reader.onload = function(event) {
                const base64 = event.target.result;
                const fontId = 'font-' + Date.now();
                const format = file.name.endsWith('.woff2') ? 'woff2' : 'truetype';
                
                extension_settings.universalFont.customFonts[fontId] = {
                    name: file.name.replace(/\.[^/.]+$/, ""),
                    data: base64,
                    format: format
                };
                
                extension_settings.universalFont.selectedFontId = fontId;
                saveSettingsDebounced();
                updateFontList($select);
                applyStyles();
                toastr.success(`Font "${file.name}" uploaded!`);
            };
            reader.readAsDataURL(file);
        });

        $settings.find('#universal-font-delete-btn').on('click', function() {
            const id = $select.val();
            if (id === 'default') return;
            
            if (confirm('Delete this font?')) {
                delete extension_settings.universalFont.customFonts[id];
                extension_settings.universalFont.selectedFontId = 'default';
                saveSettingsDebounced();
                updateFontList($select);
                applyStyles();
                toastr.info('Font removed.');
            }
        });

        $sizeInput.on('input', function() {
            extension_settings.universalFont.fontSize = parseFloat($(this).val());
            saveSettingsDebounced();
            applyStyles();
        });

        $settings.find('.inline-drawer-header').on('click', function() {
            $settings.find('.inline-drawer-content').slideToggle(200);
            $(this).closest('.inline-drawer').toggleClass('archived');
        });

        $('#extensions_settings').append($settings);
    } catch (e) {
        console.error('UniversalFont Error:', e);
    }
});
