        // --- Configuración MQTT y Umbrales ---
        var client;
        var host = "test.mosquitto.org"; 
        var port = 8080; 
        var clientId = "web-client-" + parseInt(Math.random() * 100000, 10);
        
        var TOPIC_TEMP = "/Zafiro/temp";
        var TOPIC_HUM = "/Zafiro/hum";
        var TOPIC_GAS = "/Zafiro/gas";
        
        const UMBRAL_SEGURO = 1000;
        const UMBRAL_ALERTA = 2000;
        const MAX_HISTORY_ITEMS = 10;
        
        let gasHistory = []; 

        // --- Lógica de Alerta y Sugerencias ---
        function checkGasLevel(gasValue) {
            let alertBox = document.getElementById('securityAlertBox');
            let alertHeading = document.getElementById('alertHeading');
            let alertSuggestion = document.getElementById('alertSuggestion');
            
            // Remover todas las clases de alerta antes de añadir la correcta
            alertBox.classList.remove('alert-success', 'alert-warning', 'alert-danger');

            if (gasValue > UMBRAL_ALERTA) {
                // PELIGRO
                alertBox.classList.add('alert-danger');
                alertHeading.innerHTML = 'PELIGRO AMBIENTAL: Gas Crítico';
                alertSuggestion.innerHTML = '<strong>SUGERENCIA URGENTE:</strong> EVACÚE el área inmediatamente. Active la ventilación forzada si es posible.';
                document.getElementById('gasValue').className = 'display-value text-danger';
            } else if (gasValue > UMBRAL_SEGURO) {
                // PRECAUCIÓN
                alertBox.classList.add('alert-warning');
                alertHeading.innerHTML = 'PRECAUCIÓN: Gas Elevado';
                alertSuggestion.innerHTML = '<strong>SUGERENCIA:</strong> Abra ventanas para ventilación. Monitoree de cerca la tendencia del gas. Si sube, prepare la evacuación.';
                document.getElementById('gasValue').className = 'display-value text-warning';
            } else {
                // SEGURO
                alertBox.classList.add('alert-success');
                alertHeading.innerHTML = 'Ambiente Seguro';
                alertSuggestion.innerHTML = '<strong>SUGERENCIA:</strong> Ambiente estable. El sistema Zafiro continúa monitoreando.';
                document.getElementById('gasValue').className = 'display-value text-success';
            }
        }

        // --- Lógica de Historial (LocalStorage) ---
        function loadHistory() {
            const storedHistory = localStorage.getItem('gasHistory');
            if (storedHistory) {
                gasHistory = JSON.parse(storedHistory);
                updateHistoryDisplay();
            }
        }

        function saveAndAddHistory(gasValue) {
            const now = new Date();
            const timestamp = now.toLocaleTimeString('es-ES', { hour12: false, hour: '2-digit', minute:'2-digit', second:'2-digit' });
            
            // Tomamos el estado actual del encabezado (sin emojis)
            const statusText = document.getElementById('alertHeading').textContent.split(':')[0].trim();

            const newRecord = {
                time: timestamp,
                value: gasValue,
                status: statusText
            };

            gasHistory.unshift(newRecord);
            if (gasHistory.length > MAX_HISTORY_ITEMS) {
                gasHistory.pop();
            }
            localStorage.setItem('gasHistory', JSON.stringify(gasHistory));
            updateHistoryDisplay();
        }

        function updateHistoryDisplay() {
            const list = document.getElementById('historial-list');
            list.innerHTML = ''; 
            
            if (gasHistory.length === 0) {
                const listItem = document.createElement('li');
                listItem.className = 'history-item text-muted';
                listItem.textContent = 'No hay datos en el historial aún.';
                list.appendChild(listItem);
                return;
            }

            gasHistory.forEach(record => {
                const listItem = document.createElement('li');
                listItem.className = 'history-item';
                
                let statusBadgeClass = 'bg-success';
                // Usamos includes para verificar el estado de forma flexible
                if (record.status.includes('PRECAUCIÓN')) statusBadgeClass = 'bg-warning text-dark';
                if (record.status.includes('PELIGRO')) statusBadgeClass = 'bg-danger';

                // Mostrar el texto del estado de forma limpia
                let cleanStatus = record.status.replace('PELIGRO AMBIENTAL:', 'PELIGRO').replace('PRECAUCIÓN:', 'PRECAUCIÓN').trim();
                
                listItem.innerHTML = `
                    <span>${record.time}</span>
                    <span>Gas: <strong>${record.value}</strong> ADC</span>
                    <span class="badge ${statusBadgeClass}">${cleanStatus}</span>
                `;
                list.appendChild(listItem);
            });
        }

        // --- Handlers de Mensajes y Conexión MQTT ---
        function onMessageArrived(message) {
            var payload = message.payloadString;
            var topic = message.destinationName;

            switch (topic) {
                case TOPIC_TEMP:
                    document.getElementById('tempValue').textContent = parseFloat(payload).toFixed(2);
                    break;
                case TOPIC_HUM:
                    document.getElementById('humValue').textContent = parseFloat(payload).toFixed(1);
                    break;
                case TOPIC_GAS:
                    const gasValue = parseInt(payload);
                    document.getElementById('gasValue').textContent = gasValue;
                    checkGasLevel(gasValue);
                    saveAndAddHistory(gasValue); 
                    break;
            }
        }
        
        // --- Funciones de Conexión (Actualizadas sin emojis) ---
        function updateConnectionStatus(statusText, type) {
            const statusNav = document.getElementById('connectionStatusNav');
            statusNav.textContent = `Estado: ${statusText}`;
            statusNav.className = `navbar-text ms-auto text-${type}`; 
        }

        function initMQTT() {
            client = new Paho.MQTT.Client(host, port, clientId);
            client.onConnectionLost = onConnectionLost;
            client.onMessageArrived = onMessageArrived;
            updateConnectionStatus("Conectando...", "light");
            client.connect({
                onSuccess: onConnect,
                onFailure: onFailure,
                useSSL: false,
                keepAliveInterval: 30
            });
        }

        function onConnect() {
            updateConnectionStatus("Conectado", "success");
            client.subscribe(TOPIC_TEMP);
            client.subscribe(TOPIC_HUM);
            client.subscribe(TOPIC_GAS);
        }

        function onFailure(responseObject) {
            updateConnectionStatus("Error de Conexión", "danger");
            setTimeout(initMQTT, 5000); 
        }

        function onConnectionLost(responseObject) {
            updateConnectionStatus("Conexión Perdida", "warning");
            initMQTT();
        }

        // --- Inicio de la Aplicación ---
        window.onload = function() {
            loadHistory();
            initMQTT();
        };