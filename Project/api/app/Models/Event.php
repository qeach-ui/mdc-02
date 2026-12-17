<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Event extends Model
{
    protected $fillable = [
        'title',
        'type',
        'format',
        'dates',
        'application_deadline',
        'status',
        'summary',
        'description',
        'created_by',
    ];
}
