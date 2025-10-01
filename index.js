const express = require('express');
const cors = require('cors');
const axios = require('axios');
const Joi = require('joi');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Minimal request logging (method, URL, status, duration)
app.use((req, res, next) => {
    const startTimeMs = Date.now();
    res.on('finish', () => {
        const durationMs = Date.now() - startTimeMs;
        console.log(`${req.method} ${req.originalUrl} ${res.statusCode} - ${durationMs}ms`);
    });
    next();
});

// Validation schemas
const messageSchema = Joi.object({
    phoneNumber: Joi.string()
        .pattern(/^\+?[1-9]\d{1,14}$/)
        .required()
        .messages({
            'string.pattern.base': 'Phone number must be a valid international format (e.g., +1234567890)'
        }),
    country: Joi.string().min(2).max(3).required(),
    message: Joi.string().min(1).max(1000).required(),
    counter: Joi.number().integer().min(1).max(100).required(),
    delay: Joi.number().integer().min(100).max(10000).default(1000)
});

// Helper function to convert phone number to chatId format
function phoneToChatId(phoneNumber) {
    // Remove any non-digit characters except +
    let cleaned = phoneNumber.replace(/[^\d+]/g, '');

    // Remove + if present
    if (cleaned.startsWith('+')) {
        cleaned = cleaned.substring(1);
    }

    // Return in chatId format
    return `${cleaned}@c.us`;
}

// Helper function to validate phone number with country
function validatePhoneNumber(phoneNumber, country) {
    // Basic validation - in production, you might want to use a library like libphonenumber
    const phoneRegex = /^\+?[1-9]\d{1,14}$/;
    return phoneRegex.test(phoneNumber);
}

// Mock mode for testing (explicit only via env flag)
const MOCK_MODE = false;

// Send single message
async function sendSingleMessage(chatId, message, attempt = 1) {
    if (MOCK_MODE) {
        // Simulate API delay
        await new Promise(resolve => setTimeout(resolve, 500));

        // Simulate occasional failures for testing
        if (Math.random() < 0.1) {
            throw new Error('Mock API error: Failed to send message');
        }

        return {
            success: true,
            messageId: `mock_${Date.now()}_${attempt}`,
            chatId,
            message
        };
    }
    console.log("object", process.env.ID_INSTANCE)
    try {
        const response = await axios.post(
            `https://api.green-api.com/waInstance${process.env.ID_INSTANCE}/sendMessage/${process.env.API_TOKEN_INSTANCE}`,
            {
                chatId,
                message
            },
            {
                headers: {
                    'Content-Type': 'application/json'
                },
                timeout: 10000
            }
        );

        return {
            success: true,
            messageId: response.data.idMessage,
            chatId,
            message
        };
    } catch (error) {
        throw new Error(`Green-API Error: ${error.response?.data?.message || error.message}`);
    }
}

// Main endpoint for sending bulk messages
app.post('/api/send-messages', async (req, res) => {
    try {
        // Validate input
        const { error, value } = messageSchema.validate(req.body);
        if (error) {
            return res.status(400).json({
                success: false,
                error: error.details[0].message
            });
        }

        const { phoneNumber, country, message, counter, delay } = value;

        // Validate phone number
        if (!validatePhoneNumber(phoneNumber, country)) {
            return res.status(400).json({
                success: false,
                error: 'Invalid phone number format for the selected country'
            });
        }

        // Convert phone number to chatId
        const chatId = phoneToChatId(phoneNumber);

        // Send messages with progress tracking
        const results = [];
        const errors = [];

        for (let i = 1; i <= counter; i++) {
            try {
                const result = await sendSingleMessage(chatId, message, i);
                results.push({
                    attempt: i,
                    success: true,
                    messageId: result.messageId,
                    timestamp: new Date().toISOString()
                });

                // Add delay between messages (except for the last one)
                if (i < counter) {
                    await new Promise(resolve => setTimeout(resolve, delay));
                }
            } catch (error) {
                errors.push({
                    attempt: i,
                    success: false,
                    error: error.message,
                    timestamp: new Date().toISOString()
                });
            }
        }

        // Calculate success rate
        const successCount = results.length;
        const errorCount = errors.length;
        const successRate = (successCount / counter) * 100;

        res.json({
            success: true,
            summary: {
                totalAttempts: counter,
                successful: successCount,
                failed: errorCount,
                successRate: Math.round(successRate * 100) / 100
            },
            results,
            errors: errors.length > 0 ? errors : undefined
        });

    } catch (error) {
        console.error('Server error:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error'
        });
    }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({
        success: true,
        message: 'Server is running',
        mockMode: MOCK_MODE,
        timestamp: new Date().toISOString()
    });
});

// Get supported countries (simplified list)
app.get('/api/countries', (req, res) => {
    const countries = [
        { code: 'US', name: 'United States', dialCode: '+1' },
        { code: 'GB', name: 'United Kingdom', dialCode: '+44' },
        { code: 'CA', name: 'Canada', dialCode: '+1' },
        { code: 'AU', name: 'Australia', dialCode: '+61' },
        { code: 'DE', name: 'Germany', dialCode: '+49' },
        { code: 'FR', name: 'France', dialCode: '+33' },
        { code: 'IT', name: 'Italy', dialCode: '+39' },
        { code: 'ES', name: 'Spain', dialCode: '+34' },
        { code: 'NL', name: 'Netherlands', dialCode: '+31' },
        { code: 'BE', name: 'Belgium', dialCode: '+32' },
        { code: 'CH', name: 'Switzerland', dialCode: '+41' },
        { code: 'AT', name: 'Austria', dialCode: '+43' },
        { code: 'SE', name: 'Sweden', dialCode: '+46' },
        { code: 'NO', name: 'Norway', dialCode: '+47' },
        { code: 'DK', name: 'Denmark', dialCode: '+45' },
        { code: 'FI', name: 'Finland', dialCode: '+358' },
        { code: 'PL', name: 'Poland', dialCode: '+48' },
        { code: 'CZ', name: 'Czech Republic', dialCode: '+420' },
        { code: 'HU', name: 'Hungary', dialCode: '+36' },
        { code: 'RO', name: 'Romania', dialCode: '+40' },
        { code: 'BG', name: 'Bulgaria', dialCode: '+359' },
        { code: 'HR', name: 'Croatia', dialCode: '+385' },
        { code: 'SI', name: 'Slovenia', dialCode: '+386' },
        { code: 'SK', name: 'Slovakia', dialCode: '+421' },
        { code: 'LT', name: 'Lithuania', dialCode: '+370' },
        { code: 'LV', name: 'Latvia', dialCode: '+371' },
        { code: 'EE', name: 'Estonia', dialCode: '+372' },
        { code: 'IE', name: 'Ireland', dialCode: '+353' },
        { code: 'PT', name: 'Portugal', dialCode: '+351' },
        { code: 'GR', name: 'Greece', dialCode: '+30' },
        { code: 'CY', name: 'Cyprus', dialCode: '+357' },
        { code: 'MT', name: 'Malta', dialCode: '+356' },
        { code: 'LU', name: 'Luxembourg', dialCode: '+352' },
        { code: 'IS', name: 'Iceland', dialCode: '+354' },
        { code: 'LI', name: 'Liechtenstein', dialCode: '+423' },
        { code: 'MC', name: 'Monaco', dialCode: '+377' },
        { code: 'SM', name: 'San Marino', dialCode: '+378' },
        { code: 'VA', name: 'Vatican City', dialCode: '+379' },
        { code: 'AD', name: 'Andorra', dialCode: '+376' },
        { code: 'BR', name: 'Brazil', dialCode: '+55' },
        { code: 'AR', name: 'Argentina', dialCode: '+54' },
        { code: 'MX', name: 'Mexico', dialCode: '+52' },
        { code: 'CL', name: 'Chile', dialCode: '+56' },
        { code: 'CO', name: 'Colombia', dialCode: '+57' },
        { code: 'PE', name: 'Peru', dialCode: '+51' },
        { code: 'VE', name: 'Venezuela', dialCode: '+58' },
        { code: 'EC', name: 'Ecuador', dialCode: '+593' },
        { code: 'BO', name: 'Bolivia', dialCode: '+591' },
        { code: 'PY', name: 'Paraguay', dialCode: '+595' },
        { code: 'UY', name: 'Uruguay', dialCode: '+598' },
        { code: 'GY', name: 'Guyana', dialCode: '+592' },
        { code: 'SR', name: 'Suriname', dialCode: '+597' },
        { code: 'GF', name: 'French Guiana', dialCode: '+594' },
        { code: 'FK', name: 'Falkland Islands', dialCode: '+500' },
        { code: 'IN', name: 'India', dialCode: '+91' },
        { code: 'CN', name: 'China', dialCode: '+86' },
        { code: 'JP', name: 'Japan', dialCode: '+81' },
        { code: 'KR', name: 'South Korea', dialCode: '+82' },
        { code: 'TH', name: 'Thailand', dialCode: '+66' },
        { code: 'VN', name: 'Vietnam', dialCode: '+84' },
        { code: 'ID', name: 'Indonesia', dialCode: '+62' },
        { code: 'MY', name: 'Malaysia', dialCode: '+60' },
        { code: 'SG', name: 'Singapore', dialCode: '+65' },
        { code: 'PH', name: 'Philippines', dialCode: '+63' },
        { code: 'TW', name: 'Taiwan', dialCode: '+886' },
        { code: 'HK', name: 'Hong Kong', dialCode: '+852' },
        { code: 'MO', name: 'Macau', dialCode: '+853' },
        { code: 'MN', name: 'Mongolia', dialCode: '+976' },
        { code: 'KZ', name: 'Kazakhstan', dialCode: '+7' },
        { code: 'UZ', name: 'Uzbekistan', dialCode: '+998' },
        { code: 'KG', name: 'Kyrgyzstan', dialCode: '+996' },
        { code: 'TJ', name: 'Tajikistan', dialCode: '+992' },
        { code: 'TM', name: 'Turkmenistan', dialCode: '+993' },
        { code: 'AF', name: 'Afghanistan', dialCode: '+93' },
        { code: 'PK', name: 'Pakistan', dialCode: '+92' },
        { code: 'BD', name: 'Bangladesh', dialCode: '+880' },
        { code: 'LK', name: 'Sri Lanka', dialCode: '+94' },
        { code: 'MV', name: 'Maldives', dialCode: '+960' },
        { code: 'BT', name: 'Bhutan', dialCode: '+975' },
        { code: 'NP', name: 'Nepal', dialCode: '+977' },
        { code: 'MM', name: 'Myanmar', dialCode: '+95' },
        { code: 'LA', name: 'Laos', dialCode: '+856' },
        { code: 'KH', name: 'Cambodia', dialCode: '+855' },
        { code: 'BN', name: 'Brunei', dialCode: '+673' },
        { code: 'TL', name: 'East Timor', dialCode: '+670' },
        { code: 'RU', name: 'Russia', dialCode: '+7' },
        { code: 'BY', name: 'Belarus', dialCode: '+375' },
        { code: 'UA', name: 'Ukraine', dialCode: '+380' },
        { code: 'MD', name: 'Moldova', dialCode: '+373' },
        { code: 'GE', name: 'Georgia', dialCode: '+995' },
        { code: 'AM', name: 'Armenia', dialCode: '+374' },
        { code: 'AZ', name: 'Azerbaijan', dialCode: '+994' },
        { code: 'TR', name: 'Turkey', dialCode: '+90' },
        { code: 'IR', name: 'Iran', dialCode: '+98' },
        { code: 'IQ', name: 'Iraq', dialCode: '+964' },
        { code: 'SY', name: 'Syria', dialCode: '+963' },
        { code: 'LB', name: 'Lebanon', dialCode: '+961' },
        { code: 'JO', name: 'Jordan', dialCode: '+962' },
        { code: 'IL', name: 'Israel', dialCode: '+972' },
        { code: 'PS', name: 'Palestine', dialCode: '+970' },
        { code: 'SA', name: 'Saudi Arabia', dialCode: '+966' },
        { code: 'AE', name: 'UAE', dialCode: '+971' },
        { code: 'QA', name: 'Qatar', dialCode: '+974' },
        { code: 'BH', name: 'Bahrain', dialCode: '+973' },
        { code: 'KW', name: 'Kuwait', dialCode: '+965' },
        { code: 'OM', name: 'Oman', dialCode: '+968' },
        { code: 'YE', name: 'Yemen', dialCode: '+967' },
        { code: 'EG', name: 'Egypt', dialCode: '+20' },
        { code: 'LY', name: 'Libya', dialCode: '+218' },
        { code: 'TN', name: 'Tunisia', dialCode: '+216' },
        { code: 'DZ', name: 'Algeria', dialCode: '+213' },
        { code: 'MA', name: 'Morocco', dialCode: '+212' },
        { code: 'SD', name: 'Sudan', dialCode: '+249' },
        { code: 'SS', name: 'South Sudan', dialCode: '+211' },
        { code: 'ET', name: 'Ethiopia', dialCode: '+251' },
        { code: 'ER', name: 'Eritrea', dialCode: '+291' },
        { code: 'DJ', name: 'Djibouti', dialCode: '+253' },
        { code: 'SO', name: 'Somalia', dialCode: '+252' },
        { code: 'KE', name: 'Kenya', dialCode: '+254' },
        { code: 'UG', name: 'Uganda', dialCode: '+256' },
        { code: 'TZ', name: 'Tanzania', dialCode: '+255' },
        { code: 'RW', name: 'Rwanda', dialCode: '+250' },
        { code: 'BI', name: 'Burundi', dialCode: '+257' },
        { code: 'MW', name: 'Malawi', dialCode: '+265' },
        { code: 'ZM', name: 'Zambia', dialCode: '+260' },
        { code: 'ZW', name: 'Zimbabwe', dialCode: '+263' },
        { code: 'BW', name: 'Botswana', dialCode: '+267' },
        { code: 'NA', name: 'Namibia', dialCode: '+264' },
        { code: 'ZA', name: 'South Africa', dialCode: '+27' },
        { code: 'LS', name: 'Lesotho', dialCode: '+266' },
        { code: 'SZ', name: 'Eswatini', dialCode: '+268' },
        { code: 'MG', name: 'Madagascar', dialCode: '+261' },
        { code: 'MU', name: 'Mauritius', dialCode: '+230' },
        { code: 'SC', name: 'Seychelles', dialCode: '+248' },
        { code: 'KM', name: 'Comoros', dialCode: '+269' },
        { code: 'YT', name: 'Mayotte', dialCode: '+262' },
        { code: 'RE', name: 'Réunion', dialCode: '+262' },
        { code: 'MZ', name: 'Mozambique', dialCode: '+258' },
        { code: 'AO', name: 'Angola', dialCode: '+244' },
        { code: 'CD', name: 'DR Congo', dialCode: '+243' },
        { code: 'CG', name: 'Congo', dialCode: '+242' },
        { code: 'CF', name: 'Central African Republic', dialCode: '+236' },
        { code: 'TD', name: 'Chad', dialCode: '+235' },
        { code: 'CM', name: 'Cameroon', dialCode: '+237' },
        { code: 'GQ', name: 'Equatorial Guinea', dialCode: '+240' },
        { code: 'GA', name: 'Gabon', dialCode: '+241' },
        { code: 'ST', name: 'São Tomé and Príncipe', dialCode: '+239' },
        { code: 'GH', name: 'Ghana', dialCode: '+233' },
        { code: 'TG', name: 'Togo', dialCode: '+228' },
        { code: 'BJ', name: 'Benin', dialCode: '+229' },
        { code: 'NE', name: 'Niger', dialCode: '+227' },
        { code: 'BF', name: 'Burkina Faso', dialCode: '+226' },
        { code: 'ML', name: 'Mali', dialCode: '+223' },
        { code: 'SN', name: 'Senegal', dialCode: '+221' },
        { code: 'GM', name: 'Gambia', dialCode: '+220' },
        { code: 'GN', name: 'Guinea', dialCode: '+224' },
        { code: 'GW', name: 'Guinea-Bissau', dialCode: '+245' },
        { code: 'SL', name: 'Sierra Leone', dialCode: '+232' },
        { code: 'LR', name: 'Liberia', dialCode: '+231' },
        { code: 'CI', name: 'Ivory Coast', dialCode: '+225' },
        { code: 'NG', name: 'Nigeria', dialCode: '+234' },
        { code: 'CV', name: 'Cape Verde', dialCode: '+238' },
        { code: 'MR', name: 'Mauritania', dialCode: '+222' },
        { code: 'EH', name: 'Western Sahara', dialCode: '+212' }
    ];

    res.json({
        success: true,
        countries
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    console.log(`Mock mode: ${MOCK_MODE ? 'ENABLED' : 'DISABLED'}`);
    if (MOCK_MODE) {
        console.log('⚠️  Running in MOCK MODE - No real messages will be sent');
    }
});
