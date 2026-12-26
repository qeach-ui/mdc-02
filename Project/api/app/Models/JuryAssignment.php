<?php

// 01.08 модель активного назначения члена жюри на номинацию, этап или заявку

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class JuryAssignment extends Model
{
    protected $fillable = [
        'event_id',
        'user_id',
        'target_type',
        'target_id',
        'target_label',
        'created_by',
    ];

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
