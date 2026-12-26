<?php

// 01.08 модель записи истории выдачи и снятия назначения члена жюри

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class JuryAssignmentHistory extends Model
{
    protected $fillable = [
        'event_id',
        'user_id',
        'user_name',
        'target_type',
        'target_id',
        'target_label',
        'action',
        'actor_id',
        'actor_name',
    ];

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }
}
